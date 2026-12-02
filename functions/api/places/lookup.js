import { DEFAULT_HOURS, jsonResponse } from '../../../lib/server-utils.js';

function pad2(n) {
  return String(Math.max(0, Number(n) || 0)).padStart(2, '0');
}

function mapPeriodsToHours(periods) {
  if (!Array.isArray(periods) || periods.length === 0) {
    return structuredClone(DEFAULT_HOURS);
  }

  // Google Places API 24 小時營業慣例：僅有一筆 open.day === 0, hour === 0 且無 close
  if (
    periods.length === 1 &&
    periods[0]?.open?.day === 0 &&
    periods[0]?.open?.hour === 0 &&
    !periods[0]?.close
  ) {
    const allDay = {};
    for (let d = 0; d <= 6; d++) {
      allDay[String(d)] = { open: true, start: '00:00', end: '23:59' };
    }
    return allDay;
  }

  const hours = {};
  for (let d = 0; d <= 6; d++) {
    hours[String(d)] = { open: false, start: '10:00', end: '19:00' };
  }

  for (const period of periods) {
    const open = period?.open;
    const close = period?.close;
    if (!open || typeof open.day !== 'number') continue;
    const key = String(open.day);
    if (!hours[key]) continue;

    const start = `${pad2(open.hour)}:${pad2(open.minute)}`;
    const end = close
      ? `${pad2(close.hour)}:${pad2(close.minute)}`
      : '23:59';

    // 若同日有多段時段（如午休），取最早開門與最晚打烊
    if (!hours[key].open) {
      hours[key] = { open: true, start, end };
    } else {
      if (start < hours[key].start) hours[key].start = start;
      if (end > hours[key].end) hours[key].end = end;
    }
  }

  return hours;
}

function buildSuggestedSlug(displayName, placeId) {
  const ascii = String(displayName || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 28);

  if (ascii.length >= 2) {
    return ascii;
  }

  const suffix = String(placeId || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(-6) || 'tw101';
  return `shop-${suffix}`;
}

export async function onRequestPost(context) {
  const { request, env } = context;

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: '請求格式錯誤，請提供 JSON 格式' }, 400);
  }

  const query = typeof body?.query === 'string' ? body.query.trim() : '';
  if (!query || query.length > 120) {
    return jsonResponse({ error: '請輸入 1 至 120 字元的店名或地址關鍵字' }, 400);
  }

  const apiKey = typeof env.GOOGLE_PLACES_API_KEY === 'string' ? env.GOOGLE_PLACES_API_KEY.trim() : '';
  if (!apiKey) {
    return jsonResponse({
      configured: false,
      places: [],
      message: '尚未設定 Google Places API 金鑰，請手動填寫資料',
    });
  }

  try {
    const response = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask':
          'places.id,places.displayName,places.formattedAddress,places.nationalPhoneNumber,places.regularOpeningHours,places.googleMapsUri,places.rating,places.userRatingCount',
      },
      body: JSON.stringify({
        textQuery: query,
        languageCode: 'zh-TW',
        regionCode: 'TW',
        pageSize: 5,
      }),
    });

    if (!response.ok) {
      return jsonResponse(
        {
          configured: true,
          places: [],
          message: 'Google 商家查詢服務暫時無法回應，請稍後再試或改為手動填寫',
        },
        502
      );
    }

    const payload = await response.json();
    const rawPlaces = Array.isArray(payload?.places) ? payload.places : [];

    const places = rawPlaces.map((p) => {
      const name = p?.displayName?.text || '';
      const placeId = p?.id || '';
      return {
        google_place_id: placeId,
        name,
        address: p?.formattedAddress || '',
        phone: p?.nationalPhoneNumber || '',
        maps_url: typeof p?.googleMapsUri === 'string' && p.googleMapsUri.startsWith('https://')
          ? p.googleMapsUri
          : '',
        google_rating: typeof p?.rating === 'number' ? p.rating : null,
        google_rating_count: typeof p?.userRatingCount === 'number' ? p.userRatingCount : null,
        hours: mapPeriodsToHours(p?.regularOpeningHours?.periods),
        weekday_descriptions: Array.isArray(p?.regularOpeningHours?.weekdayDescriptions)
          ? p.regularOpeningHours.weekdayDescriptions
          : [],
        suggested_slug: buildSuggestedSlug(name, placeId),
      };
    });

    return jsonResponse({
      configured: true,
      places,
      message: places.length > 0 ? `找到 ${places.length} 筆 Google 商家資料` : '找不到相符的商家，請調整關鍵字或手動填寫',
    });
  } catch {
    return jsonResponse(
      {
        configured: true,
        places: [],
        message: '連線 Google 商家服務失敗，請手動填寫店家資料',
      },
      502
    );
  }
}
