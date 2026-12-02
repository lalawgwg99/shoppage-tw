/**
 * ShopPage TW — 前端共用工具模組
 * 業種設定、台北時間營業狀態判斷、XSS 跳脫、手機預覽渲染、CSV/獨立 HTML 匯出
 */

export const BUSINESS_TYPES = {
  cafe: {
    id: 'cafe',
    label: '咖啡廳與甜點',
    accent: '#8C4A27',
    accentSoft: '#FDF4EE',
    gradientEnd: '#F5E1D2',
    recommendedTags: [
      '低消一杯飲品',
      'LINE Pay',
      '有 Wi-Fi / 插座',
      '平日不限時',
      '客滿限時 2 小時',
      '寵物友善',
      '可外帶自取',
    ],
  },
  restaurant: {
    id: 'restaurant',
    label: '餐飲美食',
    accent: '#C2410C',
    accentSoft: '#FFF7ED',
    gradientEnd: '#FDE2C8',
    recommendedTags: [
      '免收服務費',
      'LINE Pay',
      '街口支付',
      '可線上訂位',
      '提供素食選項',
      '親子友善',
      '可外帶',
    ],
  },
  beauty: {
    id: 'beauty',
    label: '美髮美甲美容',
    accent: '#4D7C6F',
    accentSoft: '#EFF6F3',
    gradientEnd: '#D6EBE3',
    recommendedTags: [
      '採全預約制',
      'LINE Pay',
      '可刷卡',
      '一對一專屬服務',
      '透明報價無強迫推銷',
      '鄰近捷運站',
    ],
  },
  home_service: {
    id: 'home_service',
    label: '居家修繕與家電',
    accent: '#1D4ED8',
    accentSoft: '#EFF6FF',
    gradientEnd: '#D6E6FF',
    recommendedTags: [
      '全區到府服務',
      '事前透明報價',
      'LINE Pay / 現金 / 轉帳',
      '完工保固 30 天',
      '市區免車馬費',
      '急件可先 LINE 估價',
    ],
  },
  classes: {
    id: 'classes',
    label: '才藝課程與家教',
    accent: '#4338CA',
    accentSoft: '#EEF2FF',
    gradientEnd: '#DCE0FF',
    recommendedTags: [
      '小班制教學',
      '提供預約體驗課',
      '一對一客製課程',
      '可開立收據',
      'LINE Pay / 轉帳',
      '零基礎友善',
    ],
  },
  fitness: {
    id: 'fitness',
    label: '運動健身與瑜珈',
    accent: '#0F766E',
    accentSoft: '#F0FDFA',
    gradientEnd: '#CCFBF1',
    recommendedTags: [
      '免綁長約',
      '單次計費 / 堂數制',
      '提供淋浴空間',
      '免費體驗預約',
      'LINE Pay',
      '女性友善空間',
    ],
  },
  shop: {
    id: 'shop',
    label: '在地零售選物',
    accent: '#B45309',
    accentSoft: '#FFFBEB',
    gradientEnd: '#FDECC8',
    recommendedTags: [
      'LINE Pay',
      '可刷卡 / 載具',
      '現場提供試聞試用',
      '可預留到店自取',
      '提供禮盒包裝',
      '寵物友善',
    ],
  },
};

export const DAY_LABELS_TW = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
export const DAY_DISPLAY_ORDER = ['1', '2', '3', '4', '5', '6', '0'];
export const SLUG_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])$/;

export function createDefaultHours() {
  return {
    '0': { open: true, start: '10:00', end: '19:00' },
    '1': { open: false, start: '10:00', end: '19:00' },
    '2': { open: true, start: '10:00', end: '19:00' },
    '3': { open: true, start: '10:00', end: '19:00' },
    '4': { open: true, start: '10:00', end: '19:00' },
    '5': { open: true, start: '10:00', end: '19:00' },
    '6': { open: true, start: '10:00', end: '19:00' },
  };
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

export function isValidOptionalHttpsUrl(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return true;
  if (!trimmed.startsWith('https://')) return false;
  try {
    const u = new URL(trimmed);
    return u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function formatPhoneForTel(phone) {
  return String(phone || '').replace(/[^0-9+]/g, '');
}

/**
 * 依據 Asia/Taipei (UTC+8) 計算即時營業狀態
 */
export function getTaiwanOpenStatus(hoursObj, date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Taipei',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const map = {};
  for (const p of parts) map[p.type] = p.value;
  const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const dayIdx = weekdayMap[map.weekday] ?? 0;
  const dayKey = String(dayIdx);
  const nowMin = (parseInt(map.hour, 10) || 0) * 60 + (parseInt(map.minute, 10) || 0);
  const hours = hoursObj || createDefaultHours();
  const today = hours[dayKey];

  if (!today || !today.open) {
    return {
      isOpen: false,
      state: 'day_off',
      badgeText: '今日公休',
      detailText: `${DAY_LABELS_TW[dayIdx]}公休`,
      dayKey,
    };
  }

  const [sh, sm] = String(today.start || '10:00').split(':').map(Number);
  const [eh, em] = String(today.end || '19:00').split(':').map(Number);
  const startMin = sh * 60 + sm;
  const endMin = eh * 60 + em;
  const overnight = endMin <= startMin;
  const isOpen = overnight
    ? nowMin >= startMin || nowMin < endMin
    : nowMin >= startMin && nowMin < endMin;

  if (isOpen) {
    return {
      isOpen: true,
      state: 'open',
      badgeText: `營業中 · 今日至 ${today.end}`,
      detailText: `今日營業時間 ${today.start}–${today.end}`,
      dayKey,
    };
  }

  if (!overnight && nowMin < startMin) {
    return {
      isOpen: false,
      state: 'before_open',
      badgeText: `尚未營業 · ${today.start} 開門`,
      detailText: `今日營業時間 ${today.start}–${today.end}`,
      dayKey,
    };
  }

  return {
    isOpen: false,
    state: 'closed',
    badgeText: '已打烊',
    detailText: `今日營業至 ${today.end}`,
    dayKey,
  };
}

export function formatTaipeiDateTime(isoOrSqlite) {
  if (!isoOrSqlite) return '';
  const normalized = String(isoOrSqlite).includes('T')
    ? String(isoOrSqlite)
    : `${String(isoOrSqlite).replace(' ', 'T')}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return String(isoOrSqlite);
  return new Intl.DateTimeFormat('zh-TW', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(d);
}

/**
 * Toast 提示
 */
let toastTimer = null;
export function showToast(message) {
  let el = document.getElementById('tw-global-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'tw-global-toast';
    el.className = 'tw-toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('is-visible');
  }, 2400);
}

export async function copyToClipboard(text, successMsg = '已複製到剪貼簿') {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMsg);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast(successMsg);
      return true;
    } catch {
      showToast('複製失敗，請手動選取複製');
      return false;
    } finally {
      document.body.removeChild(ta);
    }
  }
}

/**
 * 渲染即時手機預覽內容（供 /create.html 與 /index.html Hero 使用）
 */
export function renderMobilePreviewContent(shop) {
  const theme = BUSINESS_TYPES[shop.business_type] || BUSINESS_TYPES.cafe;
  const openStatus = getTaiwanOpenStatus(shop.hours);
  const name = shop.name?.trim() || '您的在地店家名稱';
  const tagline = shop.tagline?.trim() || '填寫一句最能代表本店特色的簡短標語';
  const tags = Array.isArray(shop.tw_tags) ? shop.tw_tags.filter(Boolean) : [];
  const menu = Array.isArray(shop.menu) ? shop.menu.filter((m) => m && m.name?.trim()) : [];
  const hasCover = shop.cover_image && isValidOptionalHttpsUrl(shop.cover_image) && shop.cover_image.trim() !== '';

  const ratingBlock =
    shop.google_rating !== null && shop.google_rating !== undefined && shop.google_rating !== ''
      ? `<div style="margin-top:10px;display:inline-flex;align-items:center;gap:4px;font-size:12px;background:rgba(255,255,255,0.88);border:1px solid #E8E2D9;padding:3px 8px;border-radius:8px;" class="tabular-nums">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="#D97706" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
          <strong>${escapeHtml(Number(shop.google_rating).toFixed(1))}</strong>
          ${shop.google_rating_count ? `<span style="color:#6B655E">(${escapeHtml(shop.google_rating_count)} 則)</span>` : ''}
        </div>`
      : '';

  const heroHtml = hasCover
    ? `<div style="background:#FFFFFF;border:1px solid #E8E2D9;border-radius:20px;overflow:hidden;margin-bottom:10px;">
        <div style="width:100%;aspect-ratio:16/10;background:${theme.accentSoft};overflow:hidden;">
          <img src="${escapeHtml(shop.cover_image.trim())}" alt="封面預覽" style="width:100%;height:100%;object-fit:cover;display:block;" />
        </div>
        <div style="padding:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
            <span style="font-size:11px;font-weight:600;color:${theme.accent};background:${theme.accentSoft};padding:3px 8px;border-radius:999px;">${escapeHtml(theme.label)}</span>
            <span class="status-badge ${openStatus.isOpen ? 'is-open' : 'is-closed'}" style="font-size:11px;padding:3px 8px;">
              <span class="status-dot"></span>${escapeHtml(openStatus.badgeText)}
            </span>
          </div>
          <div style="font-size:20px;font-weight:700;line-height:1.25;color:#1F1D1A;">${escapeHtml(name)}</div>
          <div style="margin-top:4px;font-size:12.5px;color:#6B655E;">${escapeHtml(tagline)}</div>
          ${ratingBlock}
        </div>
      </div>`
    : `<div style="background:linear-gradient(148deg, ${theme.accentSoft} 0%, #FFFFFF 55%, ${theme.gradientEnd} 100%);border:1px solid #E8E2D9;border-radius:20px;padding:16px 14px;margin-bottom:10px;">
        <div style="width:32px;height:3px;border-radius:99px;background:${theme.accent};margin-bottom:10px;"></div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
          <span style="font-size:11px;font-weight:600;color:${theme.accent};background:${theme.accentSoft};padding:3px 8px;border-radius:999px;">${escapeHtml(theme.label)}</span>
          <span class="status-badge ${openStatus.isOpen ? 'is-open' : 'is-closed'}" style="font-size:11px;padding:3px 8px;">
            <span class="status-dot"></span>${escapeHtml(openStatus.badgeText)}
          </span>
        </div>
        <div style="font-size:20px;font-weight:700;line-height:1.25;color:#1F1D1A;">${escapeHtml(name)}</div>
        <div style="margin-top:4px;font-size:12.5px;color:#6B655E;">${escapeHtml(tagline)}</div>
        ${ratingBlock}
      </div>`;

  const tagsHtml =
    tags.length > 0
      ? `<div style="background:#FFFFFF;border:1px solid #E8E2D9;border-radius:14px;padding:12px;margin-bottom:10px;display:flex;flex-wrap:wrap;gap:6px;">
          ${tags
            .map(
              (t) =>
                `<span style="font-size:11.5px;font-weight:500;background:#FAF8F5;border:1px solid #E8E2D9;border-radius:999px;padding:3px 9px;color:#1F1D1A;">${escapeHtml(t)}</span>`
            )
            .join('')}
        </div>`
      : '';

  const qaHtml = `<div style="background:#FFFFFF;border:1px solid #E8E2D9;border-radius:14px;padding:12px;margin-bottom:10px;">
    <div style="font-size:13px;font-weight:700;margin-bottom:8px;color:#1F1D1A;">快速詢問</div>
    <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:6px;">
      <div style="font-size:12px;font-weight:600;text-align:center;padding:7px;border-radius:9px;background:${theme.accent};color:#FFFFFF;">價格</div>
      <div style="font-size:12px;font-weight:600;text-align:center;padding:7px;border-radius:9px;background:#FAF8F5;border:1px solid #E8E2D9;color:#1F1D1A;">營業中</div>
      <div style="font-size:12px;font-weight:600;text-align:center;padding:7px;border-radius:9px;background:#FAF8F5;border:1px solid #E8E2D9;color:#1F1D1A;">停車交通</div>
      <div style="font-size:12px;font-weight:600;text-align:center;padding:7px;border-radius:9px;background:#FAF8F5;border:1px solid #E8E2D9;color:#1F1D1A;">訂位須知</div>
    </div>
  </div>`;

  const menuHtml =
    menu.length > 0
      ? `<div style="background:#FFFFFF;border:1px solid #E8E2D9;border-radius:14px;padding:12px;margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px;">
            <span style="font-size:13px;font-weight:700;color:#1F1D1A;">招牌品項與價目</span>
            <span style="font-size:11px;color:#6B655E;">新台幣 NT$</span>
          </div>
          ${menu
            .slice(0, 5)
            .map(
              (item, idx) => `<div style="display:flex;justify-content:space-between;gap:8px;padding:8px 0;${idx > 0 ? 'border-top:1px solid #E8E2D9;' : ''}">
                <div>
                  <div style="font-size:13px;font-weight:600;color:#1F1D1A;">${escapeHtml(item.name)}</div>
                  ${item.desc ? `<div style="font-size:11.5px;color:#6B655E;margin-top:2px;">${escapeHtml(item.desc)}</div>` : ''}
                </div>
                <div class="tabular-nums" style="font-size:13px;font-weight:700;color:${theme.accent};white-space:nowrap;">${item.price ? `NT$${escapeHtml(item.price)}` : '洽現場'}</div>
              </div>`
            )
            .join('')}
        </div>`
      : '';

  const addressHtml =
    shop.address?.trim() || shop.parking_note?.trim()
      ? `<div style="background:#FFFFFF;border:1px solid #E8E2D9;border-radius:14px;padding:12px;font-size:12px;color:#6B655E;">
          ${shop.address?.trim() ? `<div style="color:#1F1D1A;font-weight:600;margin-bottom:4px;">${escapeHtml(shop.address.trim())}</div>` : ''}
          ${shop.parking_note?.trim() ? `<div>${escapeHtml(shop.parking_note.trim())}</div>` : ''}
        </div>`
      : '';

  const hasLine = Boolean(shop.line_url && shop.line_url.trim().startsWith('https://'));
  const bottomBarHtml = `
    <div style="min-height:38px;border-radius:10px;background:#FAF8F5;border:1px solid #E8E2D9;color:#1F1D1A;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;">撥打電話</div>
    ${hasLine ? `<div style="min-height:38px;border-radius:10px;background:#06C755;color:#FFFFFF;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;">LINE 聯繫</div>` : ''}
    <div style="min-height:38px;border-radius:10px;background:${theme.accent};color:#FFFFFF;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;">預約留言</div>
  `;

  return {
    bodyHtml: heroHtml + tagsHtml + qaHtml + menuHtml + addressHtml,
    bottomBarHtml,
  };
}

/**
 * 匯出含 UTF-8 BOM 的 CSV 檔案（防止台灣 Windows Excel 開啟亂碼）
 */
export function exportInquiriesCsv(shopName, slug, inquiries) {
  const headers = ['編號', '狀態', '顧客稱呼', '聯絡電話或LINE', '希望日期時段', '詢問內容', '建立時間（台北）'];
  const csvEscape = (v) => {
    const s = String(v ?? '').replace(/\r?\n/g, ' ');
    return `"${s.replace(/"/g, '""')}"`;
  };
  const rows = [headers.map(csvEscape).join(',')];
  for (const item of inquiries || []) {
    rows.push(
      [
        item.id,
        item.is_handled ? '已處理' : '待處理',
        item.customer_name,
        item.contact_info,
        item.preferred_datetime || '',
        item.message,
        formatTaipeiDateTime(item.created_at),
      ]
        .map(csvEscape)
        .join(',')
    );
  }
  const bom = '\uFEFF';
  const blob = new Blob([bom + rows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug || 'shoppage'}-inquiries.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * 一鍵匯出可獨立部署／離線開啟的單頁 HTML 店家官網
 */
export function downloadStandaloneHtml(shop) {
  const theme = BUSINESS_TYPES[shop.business_type] || BUSINESS_TYPES.cafe;
  const openStatus = getTaiwanOpenStatus(shop.hours);
  const cleanTel = formatPhoneForTel(shop.phone);
  const hasCover = shop.cover_image && isValidOptionalHttpsUrl(shop.cover_image);

  const hoursRows = DAY_DISPLAY_ORDER.map((dayKey) => {
    const d = (shop.hours && shop.hours[dayKey]) || { open: false, start: '10:00', end: '19:00' };
    return `<li style="display:flex;justify-content:space-between;padding:7px 10px;border-radius:10px;${dayKey === openStatus.dayKey ? `background:${theme.accentSoft};font-weight:600;` : 'color:#6B655E;'}">
      <span>${escapeHtml(DAY_LABELS_TW[Number(dayKey)])}</span>
      <span style="font-variant-numeric:tabular-nums;${d.open ? '' : 'color:#B91C1C;'}">${d.open ? `${escapeHtml(d.start)} – ${escapeHtml(d.end)}` : '公休'}</span>
    </li>`;
  }).join('');

  const menuRows = (shop.menu || [])
    .map(
      (m) => `<li style="display:flex;justify-content:space-between;gap:12px;padding:12px 0;border-top:1px solid #E8E2D9;">
        <div>
          <div style="font-weight:600;">${escapeHtml(m.name)}</div>
          ${m.desc ? `<div style="font-size:13px;color:#6B655E;margin-top:2px;">${escapeHtml(m.desc)}</div>` : ''}
        </div>
        <div style="font-weight:700;color:${theme.accent};font-variant-numeric:tabular-nums;white-space:nowrap;">${m.price ? `NT$${escapeHtml(m.price)}` : '洽現場'}</div>
      </li>`
    )
    .join('');

  const tagsHtml = (shop.tw_tags || [])
    .map(
      (t) =>
        `<span style="display:inline-flex;font-size:13px;background:#FAF8F5;border:1px solid #E8E2D9;padding:5px 11px;border-radius:999px;">${escapeHtml(t)}</span>`
    )
    .join('');

  const standalone = `<!DOCTYPE html>
<html lang="zh-Hant-TW">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>${escapeHtml(shop.name)}${shop.tagline ? `｜${escapeHtml(shop.tagline)}` : ''}</title>
  <meta name="description" content="${escapeHtml(shop.tagline || shop.name)}" />
  <style>
    *{box-sizing:border-box}
    body{margin:0;background:#FAF8F5;color:#1F1D1A;font-family:"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif;line-height:1.65;padding-bottom:calc(96px + env(safe-area-inset-bottom,0px))}
    main{max-width:480px;margin:0 auto;padding:16px;display:flex;flex-direction:column;gap:14px}
    .card{background:#FFF;border:1px solid #E8E2D9;border-radius:18px;padding:18px}
    .bar-wrap{position:fixed;left:0;right:0;bottom:0;display:flex;justify-content:center}
    .bar{width:100%;max-width:480px;background:rgba(255,255,255,.95);backdrop-filter:blur(12px);border-top:1px solid #E8E2D9;padding:10px 14px calc(10px + env(safe-area-inset-bottom,0px));display:grid;grid-template-columns:repeat(auto-fit,minmax(0,1fr));gap:8px}
    .btn{min-height:46px;border-radius:12px;text-decoration:none;font-weight:700;font-size:14px;display:inline-flex;align-items:center;justify-content:center}
  </style>
</head>
<body>
  <main>
    <header style="background:${hasCover ? '#FFFFFF' : `linear-gradient(148deg, ${theme.accentSoft} 0%, #FFFFFF 55%, ${theme.gradientEnd} 100%)`};border:1px solid #E8E2D9;border-radius:24px;overflow:hidden;">
      ${hasCover ? `<img src="${escapeHtml(shop.cover_image)}" alt="${escapeHtml(shop.name)}" style="width:100%;aspect-ratio:16/10;object-fit:cover;display:block;" />` : ''}
      <div style="padding:22px 20px;">
        <span style="display:inline-block;font-size:12px;font-weight:600;color:${theme.accent};background:${theme.accentSoft};padding:4px 10px;border-radius:999px;margin-bottom:10px;">${escapeHtml(theme.label)}</span>
        <h1 style="margin:0;font-size:26px;line-height:1.25;">${escapeHtml(shop.name)}</h1>
        ${shop.tagline ? `<p style="margin:8px 0 0;color:#6B655E;font-size:15px;">${escapeHtml(shop.tagline)}</p>` : ''}
      </div>
    </header>
    ${tagsHtml ? `<section class="card" style="display:flex;flex-wrap:wrap;gap:8px;">${tagsHtml}</section>` : ''}
    ${menuRows ? `<section class="card"><h2 style="margin:0 0 8px;font-size:17px;">招牌品項與價目</h2><ul style="list-style:none;margin:0;padding:0;">${menuRows}</ul></section>` : ''}
    <section class="card">
      <h2 style="margin:0 0 10px;font-size:17px;">營業時間與位置</h2>
      <ul style="list-style:none;margin:0;padding:0;">${hoursRows}</ul>
      ${shop.address ? `<p style="margin:14px 0 6px;font-size:14px;"><strong>地址：</strong>${escapeHtml(shop.address)}</p>` : ''}
      ${shop.parking_note ? `<p style="margin:6px 0;font-size:14px;color:#6B655E;"><strong>停車與交通：</strong>${escapeHtml(shop.parking_note)}</p>` : ''}
      ${shop.faq_notes ? `<p style="margin:6px 0;font-size:14px;color:#6B655E;"><strong>消費須知：</strong>${escapeHtml(shop.faq_notes)}</p>` : ''}
      ${shop.maps_url ? `<a class="btn" href="${escapeHtml(shop.maps_url)}" target="_blank" rel="noopener noreferrer" style="margin-top:12px;width:100%;background:#FAF8F5;border:1px solid #E8E2D9;color:#1F1D1A;">開啟 Google 地圖導航</a>` : ''}
    </section>
  </main>
  <div class="bar-wrap">
    <nav class="bar">
      <a class="btn" href="tel:${escapeHtml(cleanTel)}" style="background:#FAF8F5;border:1px solid #E8E2D9;color:#1F1D1A;">撥打電話</a>
      ${shop.line_url ? `<a class="btn" href="${escapeHtml(shop.line_url)}" target="_blank" rel="noopener noreferrer" style="background:#06C755;color:#FFFFFF;">LINE 聯繫</a>` : ''}
    </nav>
  </div>
</body>
</html>`;

  const blob = new Blob([standalone], { type: 'text/html;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${shop.slug || 'shoppage'}-standalone.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
