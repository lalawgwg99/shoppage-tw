import { SLUG_REGEX, jsonResponse } from '../../../../lib/server-utils.js';

export async function onRequestPost(context) {
  const { request, params, env } = context;
  const slug = String(params.slug || '').trim().toLowerCase();

  if (!SLUG_REGEX.test(slug)) {
    return jsonResponse({ error: '無效的店家網址代碼' }, 400);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: '請提供有效的 JSON 格式資料' }, 400);
  }

  const customerName =
    typeof body?.customer_name === 'string' ? body.customer_name.trim() : '';
  const contactInfo =
    typeof body?.contact_info === 'string' ? body.contact_info.trim() : '';
  const preferredDatetime =
    typeof body?.preferred_datetime === 'string'
      ? body.preferred_datetime.trim().slice(0, 80)
      : '';
  const message =
    typeof body?.message === 'string' ? body.message.trim() : '';

  if (!customerName || customerName.length > 60) {
    return jsonResponse({ error: '請填寫您的稱呼（最多 60 字元）' }, 400);
  }
  if (!contactInfo || contactInfo.length < 3 || contactInfo.length > 80) {
    return jsonResponse({ error: '請填寫聯絡電話或 LINE ID（3 至 80 字元）' }, 400);
  }
  if (!message || message.length > 1000) {
    return jsonResponse({ error: '請填寫預約或詢問內容（最多 1000 字元）' }, 400);
  }

  try {
    const shop = await env.DB.prepare('SELECT slug FROM shops WHERE slug = ?')
      .bind(slug)
      .first();

    if (!shop) {
      return jsonResponse({ error: '找不到此店家' }, 404);
    }

    const result = await env.DB.prepare(
      `INSERT INTO inquiries (shop_slug, customer_name, contact_info, preferred_datetime, message)
       VALUES (?, ?, ?, ?, ?)`
    )
      .bind(slug, customerName, contactInfo, preferredDatetime, message)
      .run();

    return jsonResponse(
      {
        ok: true,
        id: result?.meta?.last_row_id ?? null,
        message: '已成功送出預約與詢問，店家將儘快與您聯繫',
      },
      201
    );
  } catch {
    return jsonResponse({ error: '送出預約失敗，請直接撥打店家電話或加 LINE 聯繫' }, 500);
  }
}
