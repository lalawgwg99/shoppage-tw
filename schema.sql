-- ShopPage TW — Cloudflare D1 Database Schema & Seed Data
-- 時區規範：前端與後端統一以 Asia/Taipei (UTC+8) 呈現與判斷

CREATE TABLE IF NOT EXISTS shops (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  edit_key_hash TEXT NOT NULL,
  business_type TEXT NOT NULL, -- 'cafe' | 'restaurant' | 'beauty' | 'home_service' | 'classes' | 'fitness' | 'shop'
  name TEXT NOT NULL,
  tagline TEXT,
  phone TEXT NOT NULL,
  line_url TEXT,
  maps_url TEXT,
  address TEXT,
  google_place_id TEXT,
  google_rating REAL,
  google_rating_count INTEGER,
  hours_json TEXT NOT NULL,     -- JSON: { "0": {open, start, end}, ..., "6": {...} }
  tw_tags_json TEXT,            -- JSON string array: ["低消一杯飲品", "LINE Pay", "有 Wi-Fi / 插座"]
  menu_json TEXT NOT NULL,      -- JSON array: [{ name, desc, price }]
  parking_note TEXT,
  faq_notes TEXT,
  cover_image TEXT,
  is_sample INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_slug TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  contact_info TEXT NOT NULL,
  preferred_datetime TEXT,
  message TEXT NOT NULL,
  is_handled INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (shop_slug) REFERENCES shops(slug) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS analytics_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_slug TEXT NOT NULL,
  event_type TEXT NOT NULL, -- 'view' | 'call_tap' | 'line_tap'
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (shop_slug) REFERENCES shops(slug) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_inquiries_slug_created ON inquiries(shop_slug, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_slug_type ON analytics_events(shop_slug, event_type);

-- ============================================================================
-- 台灣在地範例店家種子資料（3 家代表性業種）
-- 範例測試用編輯金鑰（僅供本機試用後台）：
--   lingya-roast      -> mts_tw_lingya202601
--   muguang-hair      -> mts_tw_muguang20261
--   kaohsiung-ac-pro  -> mts_tw_acpro2026001
-- ============================================================================

INSERT OR IGNORE INTO shops (
  slug, edit_key_hash, business_type, name, tagline, phone, line_url, maps_url,
  address, google_place_id, google_rating, google_rating_count,
  hours_json, tw_tags_json, menu_json, parking_note, faq_notes, cover_image, is_sample
) VALUES (
  'lingya-roast',
  '7cf8f3d4d31a81ad90100b87360449ab50845b6b9a58192a3888d63666556226',
  'cafe',
  '苓雅巷弄焙煎所',
  '自家小批淺中焙・老宅巷弄裡的一杯日常手沖',
  '07-338-4210',
  'https://line.me/R/ti/p/@lingyaroast',
  'https://maps.google.com/?q=%E9%AB%98%E9%9B%84%E5%B8%82%E8%8B%93%E9%9B%85%E5%8D%80%E9%9D%92%E5%B9%B4%E4%B8%80%E8%B7%AF4%E5%B7%B718%E8%99%9F',
  '高雄市苓雅區青年一路4巷18號',
  'sample_place_lingya_roast',
  4.8,
  286,
  '{"0":{"open":true,"start":"09:30","end":"20:00"},"1":{"open":false,"start":"10:00","end":"19:00"},"2":{"open":true,"start":"10:00","end":"19:00"},"3":{"open":true,"start":"10:00","end":"19:00"},"4":{"open":true,"start":"10:00","end":"19:00"},"5":{"open":true,"start":"10:00","end":"19:30"},"6":{"open":true,"start":"09:30","end":"20:00"}}',
  '["低消一杯飲品","LINE Pay","有 Wi-Fi / 插座","平日不限時","寵物友善（需牽繩或推車）"]',
  '[{"name":"衣索比亞 日曬單品手沖","desc":"花香柑橘調性，每日現磨手沖（冰／熱）","price":"160"},{"name":"自家配方 莊園拿鐵","desc":"中深焙焦糖堅果尾韻，選用鮮乳坊小農鮮奶","price":"140"},{"name":"西西里青檸氣泡咖啡","desc":"屏東新鮮無籽檸檬汁搭配濃縮咖啡","price":"150"},{"name":"焦糖海鹽巴斯克乳酪","desc":"每日限量出爐，半熟綿密口感","price":"165"},{"name":"京都宇治焙茶生乳捲","desc":"減糖鮮奶油搭配炭火焙茶蛋糕體","price":"155"}]',
  '機車可停放巷口青年一路白線內；汽車建議停放「民權青年收費停車場」，步行約 3 分鐘。捷運信義國小站 3 號出口步行約 7 分鐘。',
  '內用每人低消一杯飲品（不含甜點）；平日不限時，假日客滿時用餐限時 2 小時。4 人以上聚會請提前一日透過下方表單或官方 LINE 預約保留座位。',
  '',
  1
);

INSERT OR IGNORE INTO shops (
  slug, edit_key_hash, business_type, name, tagline, phone, line_url, maps_url,
  address, google_place_id, google_rating, google_rating_count,
  hours_json, tw_tags_json, menu_json, parking_note, faq_notes, cover_image, is_sample
) VALUES (
  'muguang-hair',
  '758dbe927cc77767d3624e4196aa4eccc677b62ebbe716eca750af178feb1ead',
  'beauty',
  '沐光髮藝工作室',
  '一對一預約制美髮空間・為台灣濕熱氣候打造的自然好整理髮型',
  '02-2708-5912',
  'https://line.me/R/ti/p/@muguanghair',
  'https://maps.google.com/?q=%E5%8F%B0%E5%8C%97%E5%B8%82%E5%A4%A7%E5%AE%89%E5%8D%80%E4%BB%81%E6%84%9B%E8%B7%AF%E5%9B%9B%E6%AE%B5300%E5%B7%B722%E5%BC%846%E8%99%9F',
  '台北市大安區仁愛路四段300巷22弄6號1樓',
  'sample_place_muguang_hair',
  4.9,
  164,
  '{"0":{"open":true,"start":"11:00","end":"19:30"},"1":{"open":false,"start":"11:00","end":"20:00"},"2":{"open":true,"start":"11:00","end":"20:00"},"3":{"open":true,"start":"11:00","end":"20:00"},"4":{"open":true,"start":"11:00","end":"20:00"},"5":{"open":true,"start":"11:00","end":"20:30"},"6":{"open":true,"start":"10:30","end":"20:30"}}',
  '["採全預約制","LINE Pay","可刷卡","一對一專屬服務","透明報價無強迫推銷"]',
  '[{"name":"質感設計剪髮（含洗髮）","desc":"依頭型與日常吹整習慣量身修剪，附肩頸舒壓","price":"850"},{"name":"日系霧感單色染髮","desc":"採用低刺激植萃染劑，含染前頭皮隔離","price":"2400"},{"name":"韓系鬆軟氣墊燙","desc":"自然蓬鬆弧度，回家手繞吹乾即可成形","price":"3200"},{"name":"京喚羽深層結構護髮","desc":"五段式修護受損髮芯，提升光澤柔順度","price":"1800"},{"name":"草本頭皮深層淨化 SPA","desc":"溫和代謝老廢角質與油脂，舒緩頭皮緊繃","price":"1200"}]',
  '捷運信義安和站 1 號出口步行約 5 分鐘；開車可停仁愛圓環地下停車場或國泰醫院周邊收費車格。',
  '全時段採預約制以確保服務品質，預約保留 15 分鐘；如需更改時間請於 24 小時前透過 LINE 告知。燙染價格會依頭髮長度現場溝通確認後再進行施作。',
  '',
  1
);

INSERT OR IGNORE INTO shops (
  slug, edit_key_hash, business_type, name, tagline, phone, line_url, maps_url,
  address, google_place_id, google_rating, google_rating_count,
  hours_json, tw_tags_json, menu_json, parking_note, faq_notes, cover_image, is_sample
) VALUES (
  'kaohsiung-ac-pro',
  'fae69d9355fc598c4506a06c84d29b478250df557a9b564d400f112f1c630d04',
  'home_service',
  '誠信冷氣家電清洗修繕',
  '大高雄在地 12 年師傅親洗・藥水透明、洗後提供 30 天保固',
  '0912-345-678',
  'https://line.me/R/ti/p/@khacpro',
  'https://maps.google.com/?q=%E9%AB%98%E9%9B%84%E5%B8%82%E5%B7%A6%E7%87%9F%E5%8D%80%E8%87%AA%E7%94%B1%E4%BA%8C%E8%B7%AF188%E8%99%9F',
  '高雄市左營區自由二路188號（大高雄全區到府服務）',
  'sample_place_kh_ac_pro',
  4.9,
  412,
  '{"0":{"open":true,"start":"09:00","end":"18:00"},"1":{"open":true,"start":"08:30","end":"20:30"},"2":{"open":true,"start":"08:30","end":"20:30"},"3":{"open":true,"start":"08:30","end":"20:30"},"4":{"open":true,"start":"08:30","end":"20:30"},"5":{"open":true,"start":"08:30","end":"20:30"},"6":{"open":true,"start":"08:30","end":"19:00"}}',
  '["大高雄到府服務","事前透明報價","LINE Pay / 現金 / 轉帳","完工保固 30 天","同址兩台以上享優惠"]',
  '[{"name":"分離式冷氣室內機深層清洗","desc":"全機防水防護罩、高壓水柱＋食品級中性洗劑清洗風鼓與鰭片","price":"1500"},{"name":"冷氣室外機高壓清洗（加購）","desc":"提升散熱效率、降低耗電，限安全可施工位置","price":"500"},{"name":"直立式洗衣機拆槽除霉清洗","desc":"拆解內外桶徹底刷除黑垢黴斑並高溫消毒","price":"1600"},{"name":"滾筒式洗衣機拆解深層清洗","desc":"歐日系滾筒專業拆洗，清除棉絮與排水槽異味","price":"3200"},{"name":"冷氣不冷 / 滴水到府檢測","desc":"查漏測壓與排水管疏通，若有維修可折抵檢測費","price":"500"}]',
  '本工作室提供大高雄全區到府服務（左營、鼓山、三民、苓雅、鳳山、楠梓、前鎮免車馬費；郊區視距離事前報價）。社區大樓請協助預留訪客臨停位置。',
  '預約時建議透過 LINE 傳送冷氣或洗衣機正面與型號貼紙照片，師傅將先確認機型與最終報價。同地址一次清洗 2 台以上冷氣，每台現折 NT$100；完工皆附 30 天非人為漏水／運轉異常保固。',
  '',
  1
);

-- 範例統計與預約種子資料（避免重複執行時倍增，僅在表為空時寫入）
INSERT INTO analytics_events (shop_slug, event_type)
SELECT 'lingya-roast', 'view' WHERE NOT EXISTS (SELECT 1 FROM analytics_events WHERE shop_slug = 'lingya-roast');
INSERT INTO analytics_events (shop_slug, event_type)
SELECT 'lingya-roast', 'line_tap' WHERE NOT EXISTS (SELECT 1 FROM analytics_events WHERE shop_slug = 'lingya-roast' AND event_type = 'line_tap');
INSERT INTO analytics_events (shop_slug, event_type)
SELECT 'lingya-roast', 'call_tap' WHERE NOT EXISTS (SELECT 1 FROM analytics_events WHERE shop_slug = 'lingya-roast' AND event_type = 'call_tap');

INSERT INTO inquiries (shop_slug, customer_name, contact_info, preferred_datetime, message, is_handled)
SELECT 'lingya-roast', '陳小姐', '0928-112-345', '本週六 14:30', '想預約 4 位靠窗座位，會點手沖與巴斯克乳酪，謝謝！', 0
WHERE NOT EXISTS (SELECT 1 FROM inquiries WHERE shop_slug = 'lingya-roast');
