-- One open search per player and game. The sentence is deleted with the row, at the latest after 14 days.
CREATE TABLE searches (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  game TEXT NOT NULL,
  server TEXT NOT NULL,
  mode TEXT NOT NULL,
  rank INTEGER,
  role TEXT NOT NULL,
  lang TEXT NOT NULL,
  mic INTEGER NOT NULL,
  hide INTEGER NOT NULL,
  text TEXT NOT NULL,
  hours TEXT NOT NULL,
  tz TEXT NOT NULL,
  asks TEXT,
  skip TEXT,
  expires_at INTEGER NOT NULL,
  seen_at INTEGER NOT NULL,
  told_at INTEGER NOT NULL DEFAULT 0,
  UNIQUE (user_id, game)
);
CREATE INDEX searches_room ON searches (game, server, seen_at);
-- What one search asked for and another one answers, by search ID.
CREATE TABLE reads (
  reader TEXT NOT NULL,
  other TEXT NOT NULL,
  seen TEXT NOT NULL,
  points REAL NOT NULL,
  PRIMARY KEY (reader, other)
);
CREATE INDEX reads_other ON reads (other);
-- An invitation to play at a set time. a_card is what b sees about a, and the other way round. Both are cleared when it ends.
CREATE TABLE asks (
  id TEXT PRIMARY KEY,
  a TEXT NOT NULL,
  b TEXT NOT NULL,
  game TEXT NOT NULL,
  server TEXT NOT NULL,
  play TEXT NOT NULL,
  a_name TEXT,
  b_name TEXT,
  at INTEGER NOT NULL,
  turn TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  until INTEGER NOT NULL,
  a_card TEXT,
  b_card TEXT,
  fit TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX asks_a ON asks (a, created_at);
CREATE INDEX asks_b ON asks (b, created_at);
CREATE TABLE push (
  endpoint TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  note TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX push_user ON push (user_id);
-- How many times the model was used today, by everyone (id = '') and by each player.
CREATE TABLE ai_uses (day TEXT NOT NULL, id TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, id));
