import { SLUG_REGEX, jsonResponse } from '../../../../lib/server-utils.js';

const ALLOWED_EVENTS = new Set(['view', 'call_tap', 'line_tap']);

export async function onRequestPost(context) {
  const { request, params, env } = context;
  const slug = String(params.slug || '').trim().toLowerCase();

  if (!SLUG_REGEX.test(slug)) {
    return jsonResponse({ error: '無效的店家網址代碼' }, 400);
  }

  let body = null;
  try {
    const rawText = await request.text();
    if (rawText) {
      body = JSON.parse(rawText);
    }
  } catch {
    return jsonResponse({ error: '無法解析追蹤事件內容' }, 400);
  }

  const eventType = typeof body?.event_type === 'string' ? body.event_type.trim() : '';
  if (!ALLOWED_EVENTS.has(eventType)) {
    return jsonResponse({ error: '不支援的追蹤事件類型' }, 400);
  }

  try {
    const shop = await env.DB.prepare('SELECT slug FROM shops WHERE slug = ?')
      .bind(slug)
      .first();

    if (!shop) {
      return jsonResponse({ error: '找不到此店家' }, 404);
    }

    await env.DB.prepare(
      'INSERT INTO analytics_events (shop_slug, event_type) VALUES (?, ?)'
    )
      .bind(slug, eventType)
      .run();

    return jsonResponse({ ok: true, event_type: eventType });
  } catch {
    return jsonResponse({ error: '寫入統計事件失敗' }, 500);
  }
}
