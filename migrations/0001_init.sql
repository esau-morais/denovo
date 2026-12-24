CREATE TABLE users (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  handle TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (provider, provider_id)
);
CREATE TABLE duos (
  id TEXT PRIMARY KEY,
  a TEXT NOT NULL,
  b TEXT NOT NULL,
  game TEXT NOT NULL,
  server TEXT NOT NULL,
  source TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'playing',
  session INTEGER NOT NULL DEFAULT 1,
  next_at INTEGER,
  next_by TEXT,
  next_ok INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX duos_a ON duos (a, updated_at);
CREATE INDEX duos_b ON duos (b, updated_at);
CREATE TABLE answers (
  duo_id TEXT NOT NULL,
  session INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  about TEXT NOT NULL,
  again INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (duo_id, session, user_id)
);
CREATE INDEX answers_about ON answers (about);
CREATE TABLE invites (
  code TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  game TEXT NOT NULL,
  server TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE reports (
  id TEXT PRIMARY KEY,
  duo_id TEXT NOT NULL,
  reporter TEXT NOT NULL,
  target TEXT NOT NULL,
  reason TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  triage TEXT,
  urgent INTEGER,
  cleared INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX reports_target ON reports (target);
