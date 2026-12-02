import {
  SLUG_REGEX,
  constantTimeEqual,
  formatShopRow,
  jsonResponse,
  sha256Hex,
  validateShopPayload,
} from '../../../../lib/server-utils.js';

export async function onRequestGet(context) {
  const { params, env } = context;
  const slug = String(params.slug || '').trim().toLowerCase();

  if (!SLUG_REGEX.test(slug)) {
    return jsonResponse({ error: '無效的店家網址代碼' }, 400);
  }

  try {
    const row = await env.DB.prepare(
      `SELECT id, slug, business_type, name, tagline, phone, line_url, maps_url,
              address, google_place_id, google_rating, google_rating_count,
              hours_json, tw_tags_json, menu_json, parking_note, faq_notes,
              cover_image, is_sample, created_at, updated_at
       FROM shops WHERE slug = ?`
    )
      .bind(slug)
      .first();

    if (!row) {
      return jsonResponse({ error: '找不到此店家' }, 404);
    }

    return jsonResponse({ shop: formatShopRow(row) });
  } catch {
    return jsonResponse({ error: '讀取店家資料失敗' }, 500);
  }
}

export async function onRequestPut(context) {
  const { request, params, env } = context;
  const slug = String(params.slug || '').trim().toLowerCase();

  if (!SLUG_REGEX.test(slug)) {
    return jsonResponse({ error: '無效的店家網址代碼' }, 400);
  }

  const editKey = (request.headers.get('x-edit-key') || '').trim();
  if (!editKey) {
    return jsonResponse({ error: '缺少編輯金鑰 (x-edit-key)' }, 401);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: '請提供有效的 JSON 格式資料' }, 400);
  }

  try {
    const existing = await env.DB.prepare('SELECT id, edit_key_hash FROM shops WHERE slug = ?')
      .bind(slug)
      .first();

    if (!existing) {
      return jsonResponse({ error: '找不到此店家' }, 404);
    }

    const providedHash = await sha256Hex(editKey);
    if (!constantTimeEqual(providedHash, existing.edit_key_hash)) {
      return jsonResponse({ error: '編輯金鑰驗證失敗，無權修改此店家資料' }, 401);
    }

    const validated = validateShopPayload(body, { requireSlug: false });
    if (validated.error) {
      return jsonResponse({ error: validated.error }, 400);
    }

    const d = validated.data;

    await env.DB.prepare(
      `UPDATE shops
       SET business_type = ?,
           name = ?,
           tagline = ?,
           phone = ?,
           line_url = ?,
           maps_url = ?,
           address = ?,
           google_place_id = ?,
           google_rating = ?,
           google_rating_count = ?,
           hours_json = ?,
           tw_tags_json = ?,
           menu_json = ?,
           parking_note = ?,
           faq_notes = ?,
           cover_image = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE slug = ?`
    )
      .bind(
        d.business_type,
        d.name,
        d.tagline,
        d.phone,
        d.line_url,
        d.maps_url,
        d.address,
        d.google_place_id,
        d.google_rating,
        d.google_rating_count,
        d.hours_json,
        d.tw_tags_json,
        d.menu_json,
        d.parking_note,
        d.faq_notes,
        d.cover_image,
        slug
      )
      .run();

    const updatedRow = await env.DB.prepare(
      `SELECT id, slug, business_type, name, tagline, phone, line_url, maps_url,
              address, google_place_id, google_rating, google_rating_count,
              hours_json, tw_tags_json, menu_json, parking_note, faq_notes,
              cover_image, is_sample, created_at, updated_at
       FROM shops WHERE slug = ?`
    )
      .bind(slug)
      .first();

    return jsonResponse({
      ok: true,
      shop: formatShopRow(updatedRow),
      message: '店家資料已即時更新',
    });
  } catch {
    return jsonResponse({ error: '更新店家資料失敗，請稍後再試' }, 500);
  }
}
