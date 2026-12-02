import {
  formatShopRow,
  generateEditKey,
  jsonResponse,
  sha256Hex,
  suggestAlternativeSlug,
  validateShopPayload,
} from '../../../lib/server-utils.js';

export async function onRequestGet(context) {
  const { env } = context;
  if (!env.DB) {
    return jsonResponse({ error: '尚未綁定 D1 資料庫 (DB)' }, 500);
  }

  try {
    const result = await env.DB.prepare(
      `SELECT id, slug, business_type, name, tagline, phone, line_url, maps_url,
              address, google_place_id, google_rating, google_rating_count,
              hours_json, tw_tags_json, menu_json, parking_note, faq_notes,
              cover_image, is_sample, created_at, updated_at
       FROM shops
       WHERE is_sample = 1
       ORDER BY id ASC
       LIMIT 12`
    ).all();

    const shops = (result.results || []).map(formatShopRow);
    return jsonResponse({ shops });
  } catch {
    return jsonResponse({ error: '無法讀取範例店家資料，請確認 D1 資料表已初始化' }, 500);
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!env.DB) {
    return jsonResponse({ error: '尚未綁定 D1 資料庫 (DB)' }, 500);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: '請提供有效的 JSON 格式資料' }, 400);
  }

  const validated = validateShopPayload(body, { requireSlug: true });
  if (validated.error) {
    return jsonResponse({ error: validated.error }, 400);
  }

  const d = validated.data;

  try {
    // 檢查 slug 是否衝突
    const existing = await env.DB.prepare('SELECT id FROM shops WHERE slug = ?')
      .bind(d.slug)
      .first();

    if (existing) {
      let suggested = suggestAlternativeSlug(d.slug);
      for (let i = 0; i < 4; i++) {
        const check = await env.DB.prepare('SELECT id FROM shops WHERE slug = ?')
          .bind(suggested)
          .first();
        if (!check) break;
        suggested = suggestAlternativeSlug(d.slug);
      }
      return jsonResponse(
        {
          error: `專屬網址代碼「${d.slug}」已被使用，建議改用「${suggested}」`,
          suggested_slug: suggested,
        },
        409
      );
    }

    // 產生免帳號明文金鑰與 SHA-256 雜湊
    const plainEditKey = generateEditKey();
    const editKeyHash = await sha256Hex(plainEditKey);

    await env.DB.prepare(
      `INSERT INTO shops (
        slug, edit_key_hash, business_type, name, tagline, phone, line_url, maps_url,
        address, google_place_id, google_rating, google_rating_count,
        hours_json, tw_tags_json, menu_json, parking_note, faq_notes, cover_image, is_sample
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
    )
      .bind(
        d.slug,
        editKeyHash,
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
        d.cover_image
      )
      .run();

    const createdRow = await env.DB.prepare(
      `SELECT id, slug, business_type, name, tagline, phone, line_url, maps_url,
              address, google_place_id, google_rating, google_rating_count,
              hours_json, tw_tags_json, menu_json, parking_note, faq_notes,
              cover_image, is_sample, created_at, updated_at
       FROM shops WHERE slug = ?`
    )
      .bind(d.slug)
      .first();

    return jsonResponse(
      {
        shop: formatShopRow(createdRow),
        edit_key: plainEditKey,
        url: `/s/${d.slug}`,
      },
      201
    );
  } catch (err) {
    if (String(err?.message || '').includes('UNIQUE')) {
      const suggested = suggestAlternativeSlug(d.slug);
      return jsonResponse(
        {
          error: `專屬網址代碼「${d.slug}」已被使用，建議改用「${suggested}」`,
          suggested_slug: suggested,
        },
        409
      );
    }
    return jsonResponse({ error: '建立店家失敗，請稍後再試' }, 500);
  }
}
