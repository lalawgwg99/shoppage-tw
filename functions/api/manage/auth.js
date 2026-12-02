import {
  SLUG_REGEX,
  constantTimeEqual,
  formatShopRow,
  jsonResponse,
  sha256Hex,
} from '../../../lib/server-utils.js';

export async function onRequestPost(context) {
  const { request, env } = context;

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: '請提供有效的 JSON 格式資料' }, 400);
  }

  const slug = typeof body?.slug === 'string' ? body.slug.trim().toLowerCase() : '';
  const editKey = typeof body?.edit_key === 'string' ? body.edit_key.trim() : '';

  if (!SLUG_REGEX.test(slug) || !editKey) {
    return jsonResponse({ error: '請輸入正確的店家網址代碼與編輯金鑰' }, 400);
  }

  try {
    const row = await env.DB.prepare('SELECT * FROM shops WHERE slug = ?')
      .bind(slug)
      .first();

    if (!row) {
      return jsonResponse({ error: '店家網址代碼或編輯金鑰錯誤' }, 401);
    }

    const providedHash = await sha256Hex(editKey);
    if (!constantTimeEqual(providedHash, row.edit_key_hash)) {
      return jsonResponse({ error: '店家網址代碼或編輯金鑰錯誤' }, 401);
    }

    // 清理超過 90 天的過期預約紀錄
    await env.DB.prepare(
      `DELETE FROM inquiries
       WHERE shop_slug = ? AND created_at < datetime('now', '-90 days')`
    )
      .bind(slug)
      .run();

    // 讀取最近 90 天內預約與詢問
    const inquiriesRes = await env.DB.prepare(
      `SELECT id, shop_slug, customer_name, contact_info, preferred_datetime,
              message, is_handled, created_at
       FROM inquiries
       WHERE shop_slug = ? AND created_at >= datetime('now', '-90 days')
       ORDER BY created_at DESC, id DESC`
    )
      .bind(slug)
      .all();

    // 彙整統計數據
    const statsRes = await env.DB.prepare(
      `SELECT event_type, COUNT(*) AS total
       FROM analytics_events
       WHERE shop_slug = ?
       GROUP BY event_type`
    )
      .bind(slug)
      .all();

    const stats = {
      views: 0,
      call_taps: 0,
      line_taps: 0,
    };

    for (const item of statsRes.results || []) {
      if (item.event_type === 'view') stats.views = Number(item.total) || 0;
      if (item.event_type === 'call_tap') stats.call_taps = Number(item.total) || 0;
      if (item.event_type === 'line_tap') stats.line_taps = Number(item.total) || 0;
    }

    const inquiries = (inquiriesRes.results || []).map((inq) => ({
      ...inq,
      is_handled: Boolean(inq.is_handled),
    }));

    return jsonResponse({
      shop: formatShopRow(row),
      stats,
      inquiries,
    });
  } catch {
    return jsonResponse({ error: '管理後台驗證失敗，請稍後再試' }, 500);
  }
}
