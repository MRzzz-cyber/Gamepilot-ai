-- GamePilot Delta Force Club Quotes, Price History, Submissions & Feedback Schema
-- Apply via: npx wrangler d1 migrations apply gamepilot-db --remote

CREATE TABLE IF NOT EXISTS club_offers (
  id TEXT PRIMARY KEY,
  club TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  region TEXT NOT NULL,
  device TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  billing_unit TEXT NOT NULL,
  price_cents INTEGER NOT NULL,
  price_max_cents INTEGER,
  guarantee_wan INTEGER,
  guarantee_label TEXT,
  cost_per_1000w REAL,
  source_url TEXT NOT NULL,
  order_url TEXT,
  source_label TEXT,
  source_kind TEXT,
  source_role TEXT,
  order_count INTEGER,
  contacts_json TEXT,
  published_at TEXT,
  last_seen_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_club_offers_cat_price
  ON club_offers(category, price_cents);

CREATE INDEX IF NOT EXISTS idx_club_offers_club
  ON club_offers(club);

CREATE TABLE IF NOT EXISTS club_price_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  offer_id TEXT NOT NULL,
  price_cents INTEGER NOT NULL,
  guarantee_wan INTEGER,
  observed_at TEXT NOT NULL,
  FOREIGN KEY (offer_id) REFERENCES club_offers(id)
);

CREATE INDEX IF NOT EXISTS idx_club_history_offer_time
  ON club_price_history(offer_id, observed_at);

CREATE TABLE IF NOT EXISTS club_submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  club_name TEXT NOT NULL,
  service_types TEXT NOT NULL,
  source_url TEXT,
  contact_channel TEXT NOT NULL,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS club_feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  offer_id TEXT NOT NULL,
  club TEXT NOT NULL,
  kind TEXT NOT NULL, -- price_up | expired | hidden_fee | verified_good
  note TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_club_feedback_offer
  ON club_feedback(offer_id, kind);
