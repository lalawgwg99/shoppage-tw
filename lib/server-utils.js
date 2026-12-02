/**
 * ShopPage TW — 共用後端工具函式（Cloudflare Pages Functions 專用）
 * 包含：業種設定、台灣時區 (Asia/Taipei) 營業狀態判斷、XSS 跳脫、輸入驗證、Web Crypto 金鑰雜湊
 */

export const BUSINESS_TYPES = {
  cafe: {
    id: 'cafe',
    label: '咖啡廳與甜點',
    accent: '#8C4A27',
    accentSoft: '#FDF4EE',
    gradientEnd: '#F5E1D2',
  },
  restaurant: {
    id: 'restaurant',
    label: '餐飲美食',
    accent: '#C2410C',
    accentSoft: '#FFF7ED',
    gradientEnd: '#FDE2C8',
  },
  beauty: {
    id: 'beauty',
    label: '美髮美甲美容',
    accent: '#4D7C6F',
    accentSoft: '#EFF6F3',
    gradientEnd: '#D6EBE3',
  },
  home_service: {
    id: 'home_service',
    label: '居家修繕與家電',
    accent: '#1D4ED8',
    accentSoft: '#EFF6FF',
    gradientEnd: '#D6E6FF',
  },
  classes: {
    id: 'classes',
    label: '才藝課程與家教',
    accent: '#4338CA',
    accentSoft: '#EEF2FF',
    gradientEnd: '#DCE0FF',
  },
  fitness: {
    id: 'fitness',
    label: '運動健身與瑜珈',
    accent: '#0F766E',
    accentSoft: '#F0FDFA',
    gradientEnd: '#CCFBF1',
  },
  shop: {
    id: 'shop',
    label: '在地零售選物',
    accent: '#B45309',
    accentSoft: '#FFFBEB',
    gradientEnd: '#FDECC8',
  },
};

export const DAY_LABELS_TW = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
export const DAY_DISPLAY_ORDER = ['1', '2', '3', '4', '5', '6', '0']; // 週一到週日

export const DEFAULT_HOURS = {
  '0': { open: true, start: '10:00', end: '19:00' },
  '1': { open: false, start: '10:00', end: '19:00' },
  '2': { open: true, start: '10:00', end: '19:00' },
  '3': { open: true, start: '10:00', end: '19:00' },
  '4': { open: true, start: '10:00', end: '19:00' },
  '5': { open: true, start: '10:00', end: '19:00' },
  '6': { open: true, start: '10:00', end: '19:00' },
};

export const SLUG_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])$/;
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeJsonForScript(obj) {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function sanitizeHttpsUrl(raw) {
  if (raw === null || raw === undefined) return '';
  const trimmed = String(raw).trim();
  if (!trimmed) return '';
  if (!trimmed.startsWith('https://')) {
    return null; // 表示格式無效
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (trimmed.length > 500) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function safeJsonParse(raw, fallback) {
  if (!raw) return fallback;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function normalizeHours(input) {
  const source = typeof input === 'string' ? safeJsonParse(input, null) : input;
  const result = {};
  for (let d = 0; d <= 6; d++) {
    const key = String(d);
    const entry = source && typeof source === 'object' ? source[key] : null;
    const open = entry ? Boolean(entry.open) : DEFAULT_HOURS[key].open;
    const start =
      entry && typeof entry.start === 'string' && TIME_REGEX.test(entry.start.trim())
        ? entry.start.trim()
        : DEFAULT_HOURS[key].start;
    const end =
      entry && typeof entry.end === 'string' && TIME_REGEX.test(entry.end.trim())
        ? entry.end.trim()
        : DEFAULT_HOURS[key].end;
    result[key] = { open, start, end };
  }
  return result;
}

export function normalizeTwTags(input) {
  const arr = typeof input === 'string' ? safeJsonParse(input, []) : input;
  if (!Array.isArray(arr)) return [];
  const seen = new Set();
  const clean = [];
  for (const item of arr) {
    if (typeof item !== 'string') continue;
    const t = item.trim().slice(0, 40);
    if (t && !seen.has(t)) {
      seen.add(t);
      clean.push(t);
    }
    if (clean.length >= 12) break;
  }
  return clean;
}

export function normalizeMenu(input) {
  const arr = typeof input === 'string' ? safeJsonParse(input, []) : input;
  if (!Array.isArray(arr)) return [];
  const clean = [];
  for (const item of arr) {
    if (!item || typeof item !== 'object') continue;
    const name = typeof item.name === 'string' ? item.name.trim().slice(0, 60) : '';
    const desc = typeof item.desc === 'string' ? item.desc.trim().slice(0, 140) : '';
    const priceRaw = item.price === null || item.price === undefined ? '' : String(item.price).trim();
    const price = priceRaw.replace(/^NT\$\s*/i, '').slice(0, 24);
    if (!name) continue;
    clean.push({ name, desc, price });
    if (clean.length >= 40) break;
  }
  return clean;
}

export function validateShopPayload(body, { requireSlug = true } = {}) {
  if (!body || typeof body !== 'object') {
    return { error: '請提供有效的 JSON 請求資料' };
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name || name.length > 80) {
    return { error: '店名為必填欄位，且不可超過 80 字元' };
  }

  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  if (!phone || phone.length < 5 || phone.length > 30) {
    return { error: '聯絡電話為必填欄位（需 5 至 30 字元）' };
  }

  let slug = '';
  if (requireSlug) {
    slug = typeof body.slug === 'string' ? body.slug.trim().toLowerCase() : '';
    if (!SLUG_REGEX.test(slug)) {
      return { error: '專屬網址代碼僅限小寫英數字與連字號 (-)，長度需為 2 至 40 字元，且頭尾不可為連字號' };
    }
  }

  const business_type =
    typeof body.business_type === 'string' && BUSINESS_TYPES[body.business_type]
      ? body.business_type
      : null;
  if (!business_type) {
    return { error: '請選擇有效的台灣業種分類' };
  }

  const line_url = sanitizeHttpsUrl(body.line_url);
  if (line_url === null) {
    return { error: 'LINE 連結必須為 https:// 開頭的合法網址' };
  }

  const maps_url = sanitizeHttpsUrl(body.maps_url);
  if (maps_url === null) {
    return { error: 'Google 地圖連結必須為 https:// 開頭的合法網址' };
  }

  const cover_image = sanitizeHttpsUrl(body.cover_image);
  if (cover_image === null) {
    return { error: '封面圖片網址必須為 https:// 開頭的合法網址' };
  }

  const tagline = typeof body.tagline === 'string' ? body.tagline.trim().slice(0, 160) : '';
  const address = typeof body.address === 'string' ? body.address.trim().slice(0, 200) : '';
  const google_place_id =
    typeof body.google_place_id === 'string' ? body.google_place_id.trim().slice(0, 120) : '';
  const parking_note =
    typeof body.parking_note === 'string' ? body.parking_note.trim().slice(0, 500) : '';
  const faq_notes =
    typeof body.faq_notes === 'string' ? body.faq_notes.trim().slice(0, 1000) : '';

  let google_rating = null;
  if (body.google_rating !== undefined && body.google_rating !== null && body.google_rating !== '') {
    const parsed = Number(body.google_rating);
    if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 5) {
      google_rating = Math.round(parsed * 10) / 10;
    }
  }

  let google_rating_count = null;
  if (
    body.google_rating_count !== undefined &&
    body.google_rating_count !== null &&
    body.google_rating_count !== ''
  ) {
    const parsed = parseInt(body.google_rating_count, 10);
    if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 10000000) {
      google_rating_count = parsed;
    }
  }

  const hours = normalizeHours(body.hours ?? body.hours_json);
  const tw_tags = normalizeTwTags(body.tw_tags ?? body.tw_tags_json);
  const menu = normalizeMenu(body.menu ?? body.menu_json);

  return {
    data: {
      slug,
      business_type,
      name,
      tagline,
      phone,
      line_url,
      maps_url,
      address,
      google_place_id,
      google_rating,
      google_rating_count,
      hours,
      hours_json: JSON.stringify(hours),
      tw_tags,
      tw_tags_json: JSON.stringify(tw_tags),
      menu,
      menu_json: JSON.stringify(menu),
      parking_note,
      faq_notes,
      cover_image,
    },
  };
}

export function formatShopRow(row) {
  if (!row) return null;
  const hours = normalizeHours(row.hours_json);
  const tw_tags = normalizeTwTags(row.tw_tags_json);
  const menu = normalizeMenu(row.menu_json);
  return {
    id: row.id,
    slug: row.slug,
    business_type: row.business_type,
    name: row.name,
    tagline: row.tagline || '',
    phone: row.phone,
    line_url: row.line_url || '',
    maps_url: row.maps_url || '',
    address: row.address || '',
    google_place_id: row.google_place_id || '',
    google_rating: row.google_rating ?? null,
    google_rating_count: row.google_rating_count ?? null,
    hours,
    tw_tags,
    menu,
    parking_note: row.parking_note || '',
    faq_notes: row.faq_notes || '',
    cover_image: row.cover_image || '',
    is_sample: Boolean(row.is_sample),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function generateEditKey() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (let i = 0; i < bytes.length; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `mts_tw_${suffix}`;
}

export async function sha256Hex(plainText) {
  const encoded = new TextEncoder().encode(String(plainText));
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function suggestAlternativeSlug(baseSlug) {
  const clean = String(baseSlug || 'shop')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32) || 'shop';
  const bytes = new Uint8Array(2);
  crypto.getRandomValues(bytes);
  const num = ((bytes[0] << 8) | bytes[1]) % 900 + 100;
  return `${clean}-${num}`;
}

/**
 * 依據 Asia/Taipei (UTC+8) 計算店家即時營業狀態
 */
export function getTaipeiNow(date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Taipei',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(date);
  const map = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const dayIndex = weekdayMap[map.weekday] ?? 0;
  const hour = parseInt(map.hour, 10) || 0;
  const minute = parseInt(map.minute, 10) || 0;
  return {
    dayIndex,
    dayKey: String(dayIndex),
    dayLabel: DAY_LABELS_TW[dayIndex],
    hour,
    minute,
    totalMinutes: hour * 60 + minute,
    timeString: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
  };
}

function parseMinutes(hhmm) {
  if (!hhmm || typeof hhmm !== 'string') return null;
  const m = TIME_REGEX.exec(hhmm.trim());
  if (!m) return null;
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

export function getTaiwanOpenStatus(hoursObj, date = new Date()) {
  const hours = normalizeHours(hoursObj);
  const now = getTaipeiNow(date);
  const today = hours[now.dayKey];

  if (!today || !today.open) {
    return {
      isOpen: false,
      state: 'day_off',
      badgeText: '今日公休',
      detailText: `${now.dayLabel}公休`,
      dayKey: now.dayKey,
      taipeiTime: now.timeString,
    };
  }

  const startMin = parseMinutes(today.start);
  const endMin = parseMinutes(today.end);
  if (startMin === null || endMin === null) {
    return {
      isOpen: false,
      state: 'unknown',
      badgeText: '營業時間依現場公告',
      detailText: '請先致電確認',
      dayKey: now.dayKey,
      taipeiTime: now.timeString,
    };
  }

  // 支援跨午夜營業（例如 18:00 - 02:00）
  const isOvernight = endMin <= startMin;
  const currentlyOpen = isOvernight
    ? now.totalMinutes >= startMin || now.totalMinutes < endMin
    : now.totalMinutes >= startMin && now.totalMinutes < endMin;

  if (currentlyOpen) {
    return {
      isOpen: true,
      state: 'open',
      badgeText: `營業中 · 今日至 ${today.end}`,
      detailText: `今日營業時間 ${today.start}–${today.end}`,
      dayKey: now.dayKey,
      taipeiTime: now.timeString,
    };
  }

  if (!isOvernight && now.totalMinutes < startMin) {
    return {
      isOpen: false,
      state: 'before_open',
      badgeText: `尚未營業 · ${today.start} 開門`,
      detailText: `今日營業時間 ${today.start}–${today.end}`,
      dayKey: now.dayKey,
      taipeiTime: now.timeString,
    };
  }

  return {
    isOpen: false,
    state: 'closed',
    badgeText: '已打烊',
    detailText: `今日營業至 ${today.end}`,
    dayKey: now.dayKey,
    taipeiTime: now.timeString,
  };
}

export function formatPhoneForTel(phone) {
  return String(phone || '').replace(/[^0-9+]/g, '');
}
