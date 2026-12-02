# Design System: ShopPage TW（台灣在地小店 30 秒一頁式手機官網產生器）

## 1. Visual Theme & Atmosphere
A tactile, warm editorial craft aesthetic tailored for Taiwanese independent local businesses — coffee roasters, neighborhood hair studios, home repair specialists, and artisan shops. The atmosphere blends Japanese-Taiwanese print signage restraint with high-clarity mobile utility: warm rice-paper surfaces, crisp hairline borders, generous breathing room, and unmistakable call-to-action hierarchy.
- **Density:** Daily App Balanced (5/10) — airy editorial spacing on landing, crisp scannable structure on mobile storefront and management console.
- **Variance:** Offset Asymmetric (6/10) — asymmetric split hero on desktop, strict mobile-first 480px centered craft on storefront pages.
- **Motion:** Fluid CSS (5/10) — tactile active push feedback, smooth modal/toast reveals, subtle CSS transitions via `transform` and `opacity` only.

## 2. Color Palette & Roles
### Foundation Neutrals (Warm Paper System)
- **Warm Paper Canvas** (`#FAF8F5`) — Primary page background across all views
- **Pure Card Surface** (`#FFFFFF`) — Elevated cards, form sheets, preview panels, and sticky action bar
- **Sand Hairline Border** (`#E8E2D9`) — 1px structural borders, card outlines, and section dividers
- **Espresso Ink** (`#1F1D1A`) — Primary headings, store names, prices, and body copy (never pure `#000000`)
- **Warm Stone Gray** (`#6B655E`) — Secondary labels, addresses, descriptions, and metadata

### Semantic & Action Colors
- **Open Status Green** (`#15803D`) on **Open Status Tint** (`#DCFCE7`) — Live `Asia/Taipei` "營業中" badge
- **Closed Status Red** (`#B91C1C`) on **Closed Status Tint** (`#FEE2E2`) — "已打烊" / "今日公休" badge and validation errors
- **LINE Official Green** (`#06C755`) — Dedicated LINE contact CTA button with pure white label

### 7 Taiwan Business Type Accent Themes (`--accent` / `--accent-soft`)
- **Roasted Coffee (`cafe` — 咖啡廳與甜點):** `#8C4A27` / `#FDF4EE` (Default platform brand accent)
- **Amber Kitchen (`restaurant` — 餐飲美食):** `#C2410C` / `#FFF7ED`
- **Sage Atelier (`beauty` — 美髮美甲美容):** `#4D7C6F` / `#EFF6F3`
- **Craft Cobalt (`home_service` — 居家修繕與家電):** `#1D4ED8` / `#EFF6FF`
- **Indigo Studio (`classes` — 才藝課程與家教):** `#4338CA` / `#EEF2FF`
- **Teal Motion (`fitness` — 運動健身與瑜珈):** `#0F766E` / `#F0FDFA`
- **Ochre Market (`shop` — 在地零售選物):** `#B45309` / `#FFFBEB`

## 3. Typography Rules
- **Primary Stack:** `"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", -apple-system, BlinkMacSystemFont, sans-serif`
- **Monospace / Technical Metadata:** `"JetBrains Mono", ui-monospace, SFMono-Regular, monospace` — Used for shop slugs, edit keys, and timestamps
- **Tabular Numerals:** Strict `font-variant-numeric: tabular-nums` on every `NT$` price, Google rating, operating hour, and analytics counter
- **Hierarchy:** Track-tight bold display headings (`-0.02em`), relaxed body line-height (`1.65`), max `65ch` reading width
- **Banned:** `Inter`, generic western serif fonts, pure `#000000`, oversaturated neon gradient text

## 4. Component Stylings
- **Buttons:** Minimum height `44px` for mobile ergonomics. Solid accent fill for primary CTA, `#06C755` for LINE CTA, crisp 1px `#E8E2D9` outline for secondary actions. Tactile `translateY(1px)` active press, zero neon outer glows.
- **Cards:** Rounded corners (`16px` / `1rem` for standard cards, `24px` / `1.5rem` for hero preview shells and signboard cards), `1px solid #E8E2D9`, warm whisper shadow `0 4px 20px rgba(31, 29, 26, 0.05)`.
- **No-Cover Signboard Card:** When `cover_image` is absent, render a composed architectural signboard using a subtle linear gradient tinted by `--accent` and `--accent-soft`, displaying business category pill, oversized shop name, and tagline — never an empty broken image box.
- **Inputs & Forms:** Explicit top label, clear Taiwanese placeholder, `1px solid #E8E2D9` on `#FFFFFF`, `12px` radius, focus ring in `--accent` (`2px`), inline validation message beneath field.
- **Storefront Bottom Action Bar:** Fixed bottom sheet aligned to `max-width: 480px`, frosted `#FFFFFF/95` backdrop blur, top hairline `#E8E2D9`, respects `env(safe-area-inset-bottom)`, houses Call (`tel:`), LINE (hidden if unset), and Inquiry jump button.
- **Q&A Quick Chips:** 4 structured pill triggers (價格、營業中、停車交通、訂位須知) revealing deterministic, grounded answers inside an accent-soft card.
- **Icons:** Clean 1.75px stroke inline SVG icons exclusively; zero raw emojis.

## 5. Layout Principles
- **Landing Page (`/`):** Max-width `1160px` container. Asymmetric 2-column desktop hero (editorial copy + single primary CTA on left; live interactive-looking mobile storefront showcase frame on right), followed by a 3-step numbered flow strip and an editorial showcase of the 3 Taiwanese sample shops.
- **30-Second Builder (`/create`):** Split studio workbench on desktop (`7fr` left structured form / `5fr` sticky live iPhone-proportioned mobile preview on right), collapsing smoothly to single column with quick preview toggle on mobile.
- **Storefront (`/s/:slug`):** Strict mobile-first centered single column (`max-width: 480px`), `96px` bottom clearance for the fixed action bar, zero horizontal overflow.
- **Management Console (`/manage`):** Clean authentication card transitioning into a structured dashboard with 3 KPI stat cards (`views`, `call_taps`, `line_taps`), tabbed pending/handled 90-day inquiry inbox with CSV & standalone HTML export, and full inline shop editor.

## 6. Motion & Interaction
- Smooth `180ms cubic-bezier(0.22, 1, 0.36, 1)` hover/active transitions using `transform` and `opacity` only.
- Subtle live status pulse dot on "營業中" badge.
- Instantaneous real-time preview synchronization in `/create` without layout thrash.

## 7. Anti-Patterns (Banned)
- No raw emojis anywhere in UI chrome
- No `Inter` font or generic AI purple/blue neon gradients
- No pure `#000000` backgrounds or text
- No fabricated uptime stats or fake marketing metrics
- No overlapping text over unmasked imagery
- No broken external placeholder images
