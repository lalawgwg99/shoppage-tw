import {
  BUSINESS_TYPES,
  DAY_DISPLAY_ORDER,
  DAY_LABELS_TW,
  SLUG_REGEX,
  escapeHtml,
  formatPhoneForTel,
  formatShopRow,
  getTaiwanOpenStatus,
  safeJsonForScript,
} from '../../lib/server-utils.js';

function renderNotFoundPage(slug) {
  return `<!DOCTYPE html>
<html lang="zh-Hant-TW">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>找不到此店家 — ShopPage TW</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;700&display=swap" rel="stylesheet" />
  <style>
    body {
      margin: 0;
      min-height: 100dvh;
      display: grid;
      place-items: center;
      background: #FAF8F5;
      color: #1F1D1A;
      font-family: "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", -apple-system, BlinkMacSystemFont, sans-serif;
      padding: 24px;
    }
    .box {
      max-width: 420px;
      width: 100%;
      background: #FFFFFF;
      border: 1px solid #E8E2D9;
      border-radius: 20px;
      padding: 32px 24px;
      text-align: center;
      box-shadow: 0 4px 20px rgba(31, 29, 26, 0.05);
    }
    .code {
      display: inline-block;
      font-family: ui-monospace, SFMono-Regular, monospace;
      font-size: 13px;
      color: #8C4A27;
      background: #FDF4EE;
      padding: 4px 10px;
      border-radius: 999px;
      margin-bottom: 14px;
    }
    h1 { margin: 0 0 8px; font-size: 22px; }
    p { margin: 0 0 24px; color: #6B655E; font-size: 15px; line-height: 1.65; }
    .actions { display: flex; flex-direction: column; gap: 10px; }
    a {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 44px;
      border-radius: 12px;
      text-decoration: none;
      font-weight: 600;
      font-size: 15px;
    }
    .primary { background: #8C4A27; color: #FFFFFF; }
    .secondary { background: #FAF8F5; color: #1F1D1A; border: 1px solid #E8E2D9; }
  </style>
</head>
<body>
  <main class="box">
    <div class="code">/s/${escapeHtml(slug)}</div>
    <h1>找不到這個店家頁面</h1>
    <p>此網址代碼尚未建立或已被變更。您可以返回首頁瀏覽台灣範例店家，或 30 秒免費建立專屬手機官網。</p>
    <div class="actions">
      <a class="primary" href="/create.html">30 秒建立我的店家官網</a>
      <a class="secondary" href="/">返回 ShopPage TW 首頁</a>
    </div>
  </main>
</body>
</html>`;
}

function buildDescription(shop, theme) {
  const parts = [];
  if (shop.tagline) parts.push(shop.tagline);
  else parts.push(`${shop.name} — ${theme.label}官方行動頁`);
  if (shop.address) parts.push(`地址：${shop.address}`);
  if (shop.phone) parts.push(`電話：${shop.phone}`);
  return parts.join('｜').slice(0, 160);
}

export async function onRequestGet(context) {
  const { params, env, request } = context;
  const slug = String(params.slug || '').trim().toLowerCase();

  if (!SLUG_REGEX.test(slug)) {
    return new Response(renderNotFoundPage(slug), {
      status: 404,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
  }

  let row;
  try {
    row = await env.DB.prepare(
      `SELECT id, slug, business_type, name, tagline, phone, line_url, maps_url,
              address, google_place_id, google_rating, google_rating_count,
              hours_json, tw_tags_json, menu_json, parking_note, faq_notes,
              cover_image, is_sample, created_at, updated_at
       FROM shops WHERE slug = ?`
    )
      .bind(slug)
      .first();
  } catch {
    return new Response('資料庫暫時無法連線，請稍後重新整理。', {
      status: 500,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  if (!row) {
    return new Response(renderNotFoundPage(slug), {
      status: 404,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
  }

  // 非同步記錄頁面瀏覽事件（無 Cookie、不阻塞 SSR 回應）
  if (typeof context.waitUntil === 'function') {
    context.waitUntil(
      env.DB.prepare('INSERT INTO analytics_events (shop_slug, event_type) VALUES (?, ?)')
        .bind(slug, 'view')
        .run()
        .catch(() => {})
    );
  }

  const shop = formatShopRow(row);
  const theme = BUSINESS_TYPES[shop.business_type] || BUSINESS_TYPES.cafe;
  const openStatus = getTaiwanOpenStatus(shop.hours);
  const urlObj = new URL(request.url);
  const pageUrl = `${urlObj.origin}/s/${shop.slug}`;
  const ogImage = shop.cover_image || `${urlObj.origin}/assets/og-default.svg`;
  const pageTitle = `${shop.name}${shop.tagline ? `｜${shop.tagline}` : ''} — ShopPage TW`;
  const pageDesc = buildDescription(shop, theme);
  const cleanTel = formatPhoneForTel(shop.phone);

  const tagsHtml =
    shop.tw_tags.length > 0
      ? `<section class="card" aria-label="消費與服務須知">
          <div class="tag-list">
            ${shop.tw_tags
              .map((tag) => `<span class="tw-tag">${escapeHtml(tag)}</span>`)
              .join('')}
          </div>
        </section>`
      : '';

  const menuHtml =
    shop.menu.length > 0
      ? `<section class="card" id="menu-section" aria-labelledby="menu-heading">
          <div class="section-head">
            <h2 id="menu-heading">招牌品項與價目</h2>
            <span class="section-sub">新台幣 NT$</span>
          </div>
          <ul class="menu-list">
            ${shop.menu
              .map(
                (item) => `<li class="menu-item">
                  <div class="menu-info">
                    <div class="menu-name">${escapeHtml(item.name)}</div>
                    ${item.desc ? `<div class="menu-desc">${escapeHtml(item.desc)}</div>` : ''}
                  </div>
                  ${
                    item.price
                      ? `<div class="menu-price tabular-nums">NT$${escapeHtml(item.price)}</div>`
                      : `<div class="menu-price menu-price-muted">洽現場</div>`
                  }
                </li>`
              )
              .join('')}
          </ul>
        </section>`
      : '';

  const hoursRowsHtml = DAY_DISPLAY_ORDER.map((dayKey) => {
    const d = shop.hours[dayKey] || { open: false, start: '10:00', end: '19:00' };
    const isToday = dayKey === openStatus.dayKey;
    const label = DAY_LABELS_TW[Number(dayKey)];
    const timeText = d.open ? `${d.start} – ${d.end}` : '公休';
    return `<li class="hours-row${isToday ? ' is-today' : ''}" data-day="${dayKey}">
      <span class="hours-day">${escapeHtml(label)}${isToday ? '<em class="today-pill">今日</em>' : ''}</span>
      <span class="hours-time tabular-nums${d.open ? '' : ' is-closed'}">${escapeHtml(timeText)}</span>
    </li>`;
  }).join('');

  const ratingHtml =
    shop.google_rating !== null
      ? `<div class="rating-chip tabular-nums" aria-label="Google 評分 ${escapeHtml(shop.google_rating)} 顆星">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
          <strong>${escapeHtml(shop.google_rating.toFixed(1))}</strong>
          ${
            shop.google_rating_count !== null
              ? `<span class="rating-count">(${escapeHtml(shop.google_rating_count.toLocaleString('zh-TW'))} 則 Google 評論)</span>`
              : `<span class="rating-count">Google 評分</span>`
          }
        </div>`
      : '';

  const coverSectionHtml = shop.cover_image
    ? `<header class="hero-card has-cover">
        <div class="cover-wrap">
          <img src="${escapeHtml(shop.cover_image)}" alt="${escapeHtml(shop.name)} 店面封面" loading="eager" />
        </div>
        <div class="hero-body">
          <div class="hero-meta-row">
            <span class="category-pill">${escapeHtml(theme.label)}</span>
            <span id="live-status-badge" class="status-pill ${openStatus.isOpen ? 'is-open' : 'is-closed'}">
              <span class="status-dot" aria-hidden="true"></span>
              <span id="live-status-text">${escapeHtml(openStatus.badgeText)}</span>
            </span>
          </div>
          <h1 class="shop-title">${escapeHtml(shop.name)}</h1>
          ${shop.tagline ? `<p class="shop-tagline">${escapeHtml(shop.tagline)}</p>` : ''}
          ${ratingHtml}
        </div>
      </header>`
    : `<header class="hero-card signboard-card">
        <div class="signboard-inner">
          <div class="hero-meta-row">
            <span class="category-pill">${escapeHtml(theme.label)}</span>
            <span id="live-status-badge" class="status-pill ${openStatus.isOpen ? 'is-open' : 'is-closed'}">
              <span class="status-dot" aria-hidden="true"></span>
              <span id="live-status-text">${escapeHtml(openStatus.badgeText)}</span>
            </span>
          </div>
          <h1 class="shop-title">${escapeHtml(shop.name)}</h1>
          ${shop.tagline ? `<p class="shop-tagline">${escapeHtml(shop.tagline)}</p>` : ''}
          ${ratingHtml}
        </div>
      </header>`;

  const clientShopPayload = safeJsonForScript({
    slug: shop.slug,
    name: shop.name,
    phone: shop.phone,
    line_url: shop.line_url,
    address: shop.address,
    hours: shop.hours,
    tw_tags: shop.tw_tags,
    menu: shop.menu,
    parking_note: shop.parking_note,
    faq_notes: shop.faq_notes,
  });

  const html = `<!DOCTYPE html>
<html lang="zh-Hant-TW">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>${escapeHtml(pageTitle)}</title>
  <meta name="description" content="${escapeHtml(pageDesc)}" />
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="zh_TW" />
  <meta property="og:site_name" content="ShopPage TW" />
  <meta property="og:title" content="${escapeHtml(shop.name)}" />
  <meta property="og:description" content="${escapeHtml(pageDesc)}" />
  <meta property="og:url" content="${escapeHtml(pageUrl)}" />
  <meta property="og:image" content="${escapeHtml(ogImage)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="theme-color" content="${escapeHtml(theme.accent)}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    :root {
      --bg-canvas: #FAF8F5;
      --bg-card: #FFFFFF;
      --border-hairline: #E8E2D9;
      --text-primary: #1F1D1A;
      --text-secondary: #6B655E;
      --status-open-text: #15803D;
      --status-open-bg: #DCFCE7;
      --status-closed-text: #B91C1C;
      --status-closed-bg: #FEE2E2;
      --line-green: #06C755;
      --accent: ${escapeHtml(theme.accent)};
      --accent-soft: ${escapeHtml(theme.accentSoft)};
      --gradient-end: ${escapeHtml(theme.gradientEnd)};
    }
    *, *::before, *::after { box-sizing: border-box; }
    html { scroll-behavior: smooth; -webkit-text-size-adjust: 100%; }
    body {
      margin: 0;
      background: var(--bg-canvas);
      color: var(--text-primary);
      font-family: "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", -apple-system, BlinkMacSystemFont, sans-serif;
      line-height: 1.65;
      padding-bottom: calc(96px + env(safe-area-inset-bottom, 0px));
      overflow-x: hidden;
    }
    .tabular-nums { font-variant-numeric: tabular-nums; }
    .shell {
      width: 100%;
      max-width: 480px;
      margin: 0 auto;
      padding: 16px 16px 24px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .hero-card {
      background: var(--bg-card);
      border: 1px solid var(--border-hairline);
      border-radius: 24px;
      overflow: hidden;
      box-shadow: 0 4px 20px rgba(31, 29, 26, 0.05);
    }
    .cover-wrap {
      width: 100%;
      aspect-ratio: 16 / 10;
      background: var(--accent-soft);
      overflow: hidden;
    }
    .cover-wrap img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .hero-body { padding: 20px; }
    .signboard-card {
      background: linear-gradient(148deg, var(--accent-soft) 0%, #FFFFFF 54%, var(--gradient-end) 100%);
      border-color: color-mix(in srgb, var(--accent) 22%, var(--border-hairline));
    }
    .signboard-inner {
      padding: 24px 20px 22px;
      position: relative;
    }
    .signboard-inner::before {
      content: "";
      display: block;
      width: 40px;
      height: 3px;
      border-radius: 999px;
      background: var(--accent);
      margin-bottom: 16px;
    }
    .hero-meta-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 12px;
    }
    .category-pill {
      display: inline-flex;
      align-items: center;
      font-size: 12px;
      font-weight: 600;
      color: var(--accent);
      background: var(--accent-soft);
      border: 1px solid color-mix(in srgb, var(--accent) 22%, transparent);
      padding: 4px 10px;
      border-radius: 999px;
      letter-spacing: 0.02em;
    }
    .status-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      font-weight: 600;
      padding: 4px 10px;
      border-radius: 999px;
    }
    .status-pill.is-open {
      background: var(--status-open-bg);
      color: var(--status-open-text);
    }
    .status-pill.is-closed {
      background: var(--status-closed-bg);
      color: var(--status-closed-text);
    }
    .status-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: currentColor;
    }
    .status-pill.is-open .status-dot {
      animation: livePulse 2s ease-in-out infinite;
    }
    @keyframes livePulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.45; transform: scale(0.85); }
    }
    .shop-title {
      margin: 0;
      font-size: 26px;
      line-height: 1.25;
      letter-spacing: -0.02em;
      font-weight: 700;
      color: var(--text-primary);
      word-break: break-word;
    }
    .shop-tagline {
      margin: 8px 0 0;
      font-size: 15px;
      color: var(--text-secondary);
      line-height: 1.6;
    }
    .rating-chip {
      margin-top: 14px;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 13px;
      color: var(--text-primary);
      background: rgba(255, 255, 255, 0.85);
      border: 1px solid var(--border-hairline);
      padding: 5px 10px;
      border-radius: 10px;
    }
    .rating-chip svg { color: #D97706; flex-shrink: 0; }
    .rating-count { color: var(--text-secondary); font-size: 12px; }

    .card {
      background: var(--bg-card);
      border: 1px solid var(--border-hairline);
      border-radius: 18px;
      padding: 18px;
      box-shadow: 0 2px 12px rgba(31, 29, 26, 0.03);
    }
    .section-head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 14px;
    }
    .section-head h2 {
      margin: 0;
      font-size: 17px;
      font-weight: 700;
      letter-spacing: -0.01em;
    }
    .section-sub {
      font-size: 12px;
      color: var(--text-secondary);
    }
    .tag-list {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .tw-tag {
      display: inline-flex;
      align-items: center;
      font-size: 13px;
      font-weight: 500;
      color: var(--text-primary);
      background: var(--bg-canvas);
      border: 1px solid var(--border-hairline);
      padding: 6px 11px;
      border-radius: 999px;
    }

    /* Q&A Assistant */
    .qa-chips {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 8px;
    }
    .qa-btn {
      min-height: 44px;
      border-radius: 12px;
      border: 1px solid var(--border-hairline);
      background: var(--bg-canvas);
      color: var(--text-primary);
      font-family: inherit;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 0 12px;
      transition: transform 160ms ease, background-color 160ms ease, border-color 160ms ease, color 160ms ease;
    }
    .qa-btn:active { transform: translateY(1px); }
    .qa-btn.is-active {
      background: var(--accent);
      border-color: var(--accent);
      color: #FFFFFF;
    }
    .qa-answer {
      margin-top: 12px;
      padding: 14px;
      border-radius: 14px;
      background: var(--accent-soft);
      border: 1px solid color-mix(in srgb, var(--accent) 20%, var(--border-hairline));
      font-size: 14px;
      color: var(--text-primary);
      line-height: 1.65;
      white-space: pre-line;
    }
    .qa-answer-title {
      font-size: 12px;
      font-weight: 700;
      color: var(--accent);
      margin-bottom: 4px;
      letter-spacing: 0.02em;
    }

    /* Menu */
    .menu-list {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .menu-item {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 14px;
      padding: 12px 0;
      border-top: 1px solid var(--border-hairline);
    }
    .menu-item:first-child { border-top: 0; padding-top: 2px; }
    .menu-item:last-child { padding-bottom: 2px; }
    .menu-name {
      font-size: 15px;
      font-weight: 600;
      color: var(--text-primary);
    }
    .menu-desc {
      margin-top: 3px;
      font-size: 13px;
      color: var(--text-secondary);
      line-height: 1.5;
    }
    .menu-price {
      flex-shrink: 0;
      font-size: 15px;
      font-weight: 700;
      color: var(--accent);
      white-space: nowrap;
    }
    .menu-price-muted { color: var(--text-secondary); font-weight: 500; font-size: 13px; }

    /* Hours & Location */
    .hours-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .hours-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 7px 10px;
      border-radius: 10px;
      font-size: 14px;
      color: var(--text-secondary);
    }
    .hours-row.is-today {
      background: var(--accent-soft);
      color: var(--text-primary);
      font-weight: 600;
    }
    .today-pill {
      font-style: normal;
      font-size: 11px;
      font-weight: 700;
      color: var(--accent);
      margin-left: 6px;
      padding: 1px 6px;
      border-radius: 999px;
      background: #FFFFFF;
      border: 1px solid color-mix(in srgb, var(--accent) 25%, transparent);
    }
    .hours-time.is-closed { color: var(--status-closed-text); }
    .info-divider {
      height: 1px;
      background: var(--border-hairline);
      margin: 14px 0;
    }
    .info-block {
      display: flex;
      gap: 10px;
      align-items: flex-start;
      font-size: 14px;
      color: var(--text-primary);
      margin-bottom: 10px;
    }
    .info-block svg { color: var(--accent); flex-shrink: 0; margin-top: 3px; }
    .info-label { font-size: 12px; color: var(--text-secondary); margin-bottom: 2px; }
    .maps-btn {
      margin-top: 12px;
      width: 100%;
      min-height: 44px;
      border-radius: 12px;
      border: 1px solid var(--border-hairline);
      background: var(--bg-canvas);
      color: var(--text-primary);
      text-decoration: none;
      font-size: 14px;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      transition: transform 160ms ease, border-color 160ms ease;
    }
    .maps-btn:active { transform: translateY(1px); }

    /* Inquiry Form */
    .field { margin-bottom: 12px; }
    .field label {
      display: block;
      font-size: 13px;
      font-weight: 600;
      margin-bottom: 5px;
      color: var(--text-primary);
    }
    .req { color: var(--status-closed-text); }
    .field input, .field textarea {
      width: 100%;
      min-height: 44px;
      border: 1px solid var(--border-hairline);
      border-radius: 12px;
      background: #FFFFFF;
      color: var(--text-primary);
      font-family: inherit;
      font-size: 15px;
      padding: 10px 12px;
      outline: none;
      transition: border-color 160ms ease, box-shadow 160ms ease;
    }
    .field textarea { min-height: 92px; resize: vertical; }
    .field input:focus, .field textarea:focus {
      border-color: var(--accent);
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 16%, transparent);
    }
    .submit-btn {
      width: 100%;
      min-height: 46px;
      border: 0;
      border-radius: 12px;
      background: var(--accent);
      color: #FFFFFF;
      font-family: inherit;
      font-size: 15px;
      font-weight: 700;
      cursor: pointer;
      transition: transform 160ms ease, opacity 160ms ease;
    }
    .submit-btn:active { transform: translateY(1px); }
    .submit-btn:disabled { opacity: 0.65; cursor: not-allowed; }
    .form-feedback {
      margin-top: 12px;
      padding: 12px 14px;
      border-radius: 12px;
      font-size: 14px;
      font-weight: 500;
      display: none;
    }
    .form-feedback.is-success {
      display: block;
      background: var(--status-open-bg);
      color: var(--status-open-text);
    }
    .form-feedback.is-error {
      display: block;
      background: var(--status-closed-bg);
      color: var(--status-closed-text);
    }

    .page-footer {
      text-align: center;
      font-size: 12px;
      color: var(--text-secondary);
      padding: 8px 0 4px;
    }
    .page-footer a {
      color: var(--text-primary);
      font-weight: 600;
      text-decoration: none;
      border-bottom: 1px solid var(--border-hairline);
    }

    /* Fixed Bottom Action Bar */
    .bottom-bar-wrap {
      position: fixed;
      left: 0;
      right: 0;
      bottom: 0;
      z-index: 50;
      display: flex;
      justify-content: center;
      pointer-events: none;
    }
    .bottom-bar {
      pointer-events: auto;
      width: 100%;
      max-width: 480px;
      background: rgba(255, 255, 255, 0.94);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border-top: 1px solid var(--border-hairline);
      padding: 10px 14px calc(10px + env(safe-area-inset-bottom, 0px));
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(0, 1fr));
      gap: 8px;
      box-shadow: 0 -4px 20px rgba(31, 29, 26, 0.06);
    }
    .action-btn {
      min-height: 46px;
      border-radius: 12px;
      text-decoration: none;
      font-family: inherit;
      font-size: 14px;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      border: 1px solid transparent;
      cursor: pointer;
      transition: transform 150ms ease, opacity 150ms ease;
      white-space: nowrap;
      padding: 0 10px;
    }
    .action-btn:active { transform: translateY(1px); }
    .action-call {
      background: var(--bg-canvas);
      border-color: var(--border-hairline);
      color: var(--text-primary);
    }
    .action-line {
      background: var(--line-green);
      color: #FFFFFF;
    }
    .action-book {
      background: var(--accent);
      color: #FFFFFF;
    }
  </style>
</head>
<body>
  <main class="shell">
    ${coverSectionHtml}

    ${tagsHtml}

    <section class="card" aria-labelledby="qa-heading">
      <div class="section-head">
        <h2 id="qa-heading">快速詢問</h2>
        <span class="section-sub">依店家實際填寫資訊回覆</span>
      </div>
      <div class="qa-chips" role="group" aria-label="常見問題快捷按鈕">
        <button type="button" class="qa-btn is-active" data-qa="price">價格</button>
        <button type="button" class="qa-btn" data-qa="hours">營業中</button>
        <button type="button" class="qa-btn" data-qa="parking">停車交通</button>
        <button type="button" class="qa-btn" data-qa="booking">訂位須知</button>
      </div>
      <div class="qa-answer" id="qa-answer-box" aria-live="polite">
        <div class="qa-answer-title" id="qa-answer-title">價格與價目參考</div>
        <div id="qa-answer-body"></div>
      </div>
    </section>

    ${menuHtml}

    <section class="card" id="hours-location-section" aria-labelledby="hours-heading">
      <div class="section-head">
        <h2 id="hours-heading">營業時間與位置</h2>
        <span class="section-sub">台北時間 UTC+8</span>
      </div>
      <ul class="hours-list">${hoursRowsHtml}</ul>

      ${
        shop.address || shop.parking_note || shop.faq_notes || shop.maps_url
          ? `<div class="info-divider"></div>`
          : ''
      }

      ${
        shop.address
          ? `<div class="info-block">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
              <div>
                <div class="info-label">門市地址</div>
                <div>${escapeHtml(shop.address)}</div>
              </div>
            </div>`
          : ''
      }

      ${
        shop.parking_note
          ? `<div class="info-block">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M9 17V7h4a3 3 0 0 1 0 6H9"/></svg>
              <div>
                <div class="info-label">停車與交通指引</div>
                <div>${escapeHtml(shop.parking_note)}</div>
              </div>
            </div>`
          : ''
      }

      ${
        shop.faq_notes
          ? `<div class="info-block">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
              <div>
                <div class="info-label">消費與預約提醒</div>
                <div>${escapeHtml(shop.faq_notes)}</div>
              </div>
            </div>`
          : ''
      }

      ${
        shop.maps_url
          ? `<a class="maps-btn" href="${escapeHtml(shop.maps_url)}" target="_blank" rel="noopener noreferrer">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>
              開啟 Google 地圖導航
            </a>`
          : ''
      }
    </section>

    <section class="card" id="inquiry-section" aria-labelledby="inquiry-heading">
      <div class="section-head">
        <h2 id="inquiry-heading">線上預約 / 留言詢問</h2>
        <span class="section-sub">直達店家收件匣</span>
      </div>
      <form id="inquiry-form" novalidate>
        <div class="field">
          <label for="customer_name">您的稱呼 <span class="req">*</span></label>
          <input id="customer_name" name="customer_name" type="text" maxlength="60" placeholder="例如：林小姐、陳先生" required />
        </div>
        <div class="field">
          <label for="contact_info">聯絡電話或 LINE ID <span class="req">*</span></label>
          <input id="contact_info" name="contact_info" type="text" maxlength="80" placeholder="例如：0912-345-678 或 LINE ID" required />
        </div>
        <div class="field">
          <label for="preferred_datetime">希望日期與時段（選填）</label>
          <input id="preferred_datetime" name="preferred_datetime" type="text" maxlength="80" placeholder="例如：本週六 14:30、週三晚上" />
        </div>
        <div class="field">
          <label for="message">預約項目或詢問內容 <span class="req">*</span></label>
          <textarea id="message" name="message" maxlength="1000" placeholder="請簡述人數、欲預約服務或想確認的細節" required></textarea>
        </div>
        <button type="submit" id="inquiry-submit" class="submit-btn">送出預約 / 詢問</button>
        <div id="inquiry-feedback" class="form-feedback" role="status"></div>
      </form>
    </section>

    <footer class="page-footer">
      本頁由 <a href="/">ShopPage TW</a> 產生・不植入任何廣告追蹤 Cookie ・
      <a href="/manage.html?slug=${encodeURIComponent(shop.slug)}">店家管理</a>
    </footer>
  </main>

  <div class="bottom-bar-wrap">
    <nav class="bottom-bar" aria-label="快速聯絡店家">
      <a class="action-btn action-call" id="btn-call-shop" href="tel:${escapeHtml(cleanTel)}">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
        撥打電話
      </a>
      ${
        shop.line_url
          ? `<a class="action-btn action-line" id="btn-line-shop" href="${escapeHtml(shop.line_url)}" target="_blank" rel="noopener noreferrer">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3C6.48 3 2 6.58 2 11c0 2.85 1.88 5.36 4.71 6.78-.16.58-.58 2.11-.67 2.44-.11.41.15.4.32.29.13-.09 2.09-1.42 2.94-2 .87.13 1.78.2 2.7.2 5.52 0 10-3.58 10-8S17.52 3 12 3z"/></svg>
              LINE 聯繫
            </a>`
          : ''
      }
      <button type="button" class="action-btn action-book" id="btn-scroll-inquiry">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
        預約留言
      </button>
    </nav>
  </div>

  <script>
    (function () {
      const SHOP = ${clientShopPayload};
      const DAY_LABELS = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
      const CONTACT_GUIDE = SHOP.line_url
        ? '請直接撥打電話（' + SHOP.phone + '）或點擊下方 LINE 聯繫詢問。'
        : '請直接撥打電話（' + SHOP.phone + '）洽詢店家。';

      function getTaipeiStatus() {
        const parts = new Intl.DateTimeFormat('en-US', {
          timeZone: 'Asia/Taipei',
          weekday: 'short',
          hour: '2-digit',
          minute: '2-digit',
          hourCycle: 'h23'
        }).formatToParts(new Date());
        const map = {};
        for (const p of parts) map[p.type] = p.value;
        const wMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
        const dayIdx = wMap[map.weekday] ?? 0;
        const dayKey = String(dayIdx);
        const nowMin = (parseInt(map.hour, 10) || 0) * 60 + (parseInt(map.minute, 10) || 0);
        const today = SHOP.hours && SHOP.hours[dayKey];
        if (!today || !today.open) {
          return { isOpen: false, badge: '今日公休', detail: DAY_LABELS[dayIdx] + '為公休日。', dayKey };
        }
        const [sh, sm] = today.start.split(':').map(Number);
        const [eh, em] = today.end.split(':').map(Number);
        const startMin = sh * 60 + sm;
        const endMin = eh * 60 + em;
        const overnight = endMin <= startMin;
        const isOpen = overnight ? (nowMin >= startMin || nowMin < endMin) : (nowMin >= startMin && nowMin < endMin);
        if (isOpen) {
          return {
            isOpen: true,
            badge: '營業中 · 今日至 ' + today.end,
            detail: '目前營業中，今日（' + DAY_LABELS[dayIdx] + '）營業時間為 ' + today.start + ' – ' + today.end + '。',
            dayKey
          };
        }
        if (!overnight && nowMin < startMin) {
          return {
            isOpen: false,
            badge: '尚未營業 · ' + today.start + ' 開門',
            detail: '目前尚未營業，今日（' + DAY_LABELS[dayIdx] + '）將於 ' + today.start + ' 開始營業至 ' + today.end + '。',
            dayKey
          };
        }
        return {
          isOpen: false,
          badge: '已打烊',
          detail: '今日（' + DAY_LABELS[dayIdx] + '）已打烊（營業時間為 ' + today.start + ' – ' + today.end + '）。',
          dayKey
        };
      }

      function refreshLiveStatus() {
        const status = getTaipeiStatus();
        const badgeEl = document.getElementById('live-status-badge');
        const textEl = document.getElementById('live-status-text');
        if (badgeEl && textEl) {
          badgeEl.classList.toggle('is-open', status.isOpen);
          badgeEl.classList.toggle('is-closed', !status.isOpen);
          textEl.textContent = status.badge;
        }
      }

      function getQaResponse(topic) {
        if (topic === 'price') {
          if (!SHOP.menu || SHOP.menu.length === 0) {
            return {
              title: '價格與價目參考',
              body: '店家尚未於頁面填寫公開價目，' + CONTACT_GUIDE
            };
          }
          const lines = SHOP.menu.slice(0, 6).map(function (m) {
            return '・' + m.name + (m.price ? '：NT$' + m.price : '：依現場報價');
          });
          if (SHOP.menu.length > 6) {
            lines.push('…其餘共 ' + SHOP.menu.length + ' 項請見下方完整價目表。');
          }
          return { title: '價格與價目參考', body: lines.join('\\n') };
        }

        if (topic === 'hours') {
          const status = getTaipeiStatus();
          const closedDays = [];
          for (let i = 0; i <= 6; i++) {
            const h = SHOP.hours && SHOP.hours[String(i)];
            if (h && !h.open) closedDays.push(DAY_LABELS[i]);
          }
          const restInfo = closedDays.length > 0 ? '固定公休日：' + closedDays.join('、') + '。' : '目前一週七日皆有營業。';
          return {
            title: '即時營業狀態（台北時間）',
            body: status.detail + '\\n' + restInfo
          };
        }

        if (topic === 'parking') {
          const parts = [];
          if (SHOP.address) parts.push('門市地址：' + SHOP.address);
          if (SHOP.parking_note) parts.push(SHOP.parking_note);
          if (!SHOP.parking_note) {
            parts.push('店家尚未填寫詳細停車交通說明，' + CONTACT_GUIDE);
          }
          return { title: '停車與交通指引', body: parts.join('\\n') };
        }

        const bookingParts = [];
        if (SHOP.tw_tags && SHOP.tw_tags.length > 0) {
          bookingParts.push('消費特色：' + SHOP.tw_tags.join('、'));
        }
        if (SHOP.faq_notes) {
          bookingParts.push(SHOP.faq_notes);
        } else {
          bookingParts.push('店家尚未填寫專屬訂位規則，' + CONTACT_GUIDE);
        }
        return { title: '訂位與消費須知', body: bookingParts.join('\\n') };
      }

      function setQaTopic(topic) {
        const res = getQaResponse(topic);
        const titleEl = document.getElementById('qa-answer-title');
        const bodyEl = document.getElementById('qa-answer-body');
        if (titleEl) titleEl.textContent = res.title;
        if (bodyEl) bodyEl.textContent = res.body;
        document.querySelectorAll('.qa-btn').forEach(function (btn) {
          btn.classList.toggle('is-active', btn.getAttribute('data-qa') === topic);
        });
      }

      document.querySelectorAll('.qa-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          setQaTopic(btn.getAttribute('data-qa'));
        });
      });

      function trackEvent(eventType) {
        const endpoint = '/api/shops/' + encodeURIComponent(SHOP.slug) + '/track';
        const payload = JSON.stringify({ event_type: eventType });
        try {
          if (navigator.sendBeacon) {
            const blob = new Blob([payload], { type: 'application/json' });
            navigator.sendBeacon(endpoint, blob);
            return;
          }
        } catch (e) {}
        fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          keepalive: true
        }).catch(function () {});
      }

      const callBtn = document.getElementById('btn-call-shop');
      if (callBtn) {
        callBtn.addEventListener('click', function () {
          trackEvent('call_tap');
        });
      }

      const lineBtn = document.getElementById('btn-line-shop');
      if (lineBtn) {
        lineBtn.addEventListener('click', function () {
          trackEvent('line_tap');
        });
      }

      const scrollBtn = document.getElementById('btn-scroll-inquiry');
      if (scrollBtn) {
        scrollBtn.addEventListener('click', function () {
          const target = document.getElementById('inquiry-section');
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          const nameInput = document.getElementById('customer_name');
          if (nameInput) setTimeout(function () { nameInput.focus({ preventScroll: true }); }, 350);
        });
      }

      const form = document.getElementById('inquiry-form');
      const submitBtn = document.getElementById('inquiry-submit');
      const feedback = document.getElementById('inquiry-feedback');

      if (form) {
        form.addEventListener('submit', async function (e) {
          e.preventDefault();
          feedback.className = 'form-feedback';
          feedback.textContent = '';

          const payload = {
            customer_name: form.customer_name.value.trim(),
            contact_info: form.contact_info.value.trim(),
            preferred_datetime: form.preferred_datetime.value.trim(),
            message: form.message.value.trim()
          };

          if (!payload.customer_name || !payload.contact_info || !payload.message) {
            feedback.className = 'form-feedback is-error';
            feedback.textContent = '請完整填寫您的稱呼、聯絡方式與詢問內容。';
            return;
          }

          submitBtn.disabled = true;
          submitBtn.textContent = '送出中…';

          try {
            const resp = await fetch('/api/shops/' + encodeURIComponent(SHOP.slug) + '/inquiries', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload)
            });
            const data = await resp.json().catch(function () { return {}; });
            if (!resp.ok) {
              throw new Error(data.error || '送出失敗，請稍後再試');
            }
            form.reset();
            feedback.className = 'form-feedback is-success';
            feedback.textContent = data.message || '已送出預約與詢問，店家將儘快與您聯繫！';
          } catch (err) {
            feedback.className = 'form-feedback is-error';
            feedback.textContent = err.message || '送出失敗，請直接撥打電話聯繫店家。';
          } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = '送出預約 / 詢問';
          }
        });
      }

      refreshLiveStatus();
      setQaTopic('price');
    })();
  </script>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=0, must-revalidate',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
