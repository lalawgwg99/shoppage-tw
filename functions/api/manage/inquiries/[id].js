import {
  constantTimeEqual,
  jsonResponse,
  sha256Hex,
} from '../../../../lib/server-utils.js';

export async function onRequestPatch(context) {
  const { request, params, env } = context;

  const inquiryId = parseInt(params.id, 10);
  if (!Number.isInteger(inquiryId) || inquiryId <= 0) {
    return jsonResponse({ error: '無效的預約編號' }, 400);
  }

  const editKey = (request.headers.get('x-edit-key') || '').trim();
  const headerSlug = (request.headers.get('x-shop-slug') || '').trim().toLowerCase();

  if (!editKey) {
    return jsonResponse({ error: '缺少編輯金鑰 (x-edit-key)' }, 401);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: '請提供有效的 JSON 格式資料' }, 400);
  }

  if (typeof body?.is_handled !== 'boolean' && body?.is_handled !== 0 && body?.is_handled !== 1) {
    return jsonResponse({ error: '請提供有效的處理狀態 (is_handled)' }, 400);
  }

  const nextHandled = body.is_handled ? 1 : 0;

  try {
    const inquiry = await env.DB.prepare(
      'SELECT id, shop_slug FROM inquiries WHERE id = ?'
    )
      .bind(inquiryId)
      .first();

    if (!inquiry) {
      return jsonResponse({ error: '找不到此筆預約紀錄' }, 404);
    }

    if (headerSlug && headerSlug !== inquiry.shop_slug) {
      return jsonResponse({ error: '無權操作其他店家的預約紀錄' }, 403);
    }

    const shop = await env.DB.prepare('SELECT edit_key_hash FROM shops WHERE slug = ?')
      .bind(inquiry.shop_slug)
      .first();

    if (!shop) {
      return jsonResponse({ error: '找不到對應店家' }, 404);
    }

    const providedHash = await sha256Hex(editKey);
    if (!constantTimeEqual(providedHash, shop.edit_key_hash)) {
      return jsonResponse({ error: '編輯金鑰驗證失敗' }, 401);
    }

    await env.DB.prepare('UPDATE inquiries SET is_handled = ? WHERE id = ?')
      .bind(nextHandled, inquiryId)
      .run();

    return jsonResponse({
      ok: true,
      id: inquiryId,
      is_handled: Boolean(nextHandled),
    });
  } catch {
    return jsonResponse({ error: '更新預約處理狀態失敗' }, 500);
  }
}
