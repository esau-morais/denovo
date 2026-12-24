-- What one player tapped about the other after playing. A JSON list from SAID in shared/style.ts.
ALTER TABLE answers ADD COLUMN tags TEXT;
-- How the two compared when the queue paired them, as numbers only. Used to learn which rules make pairs last.
ALTER TABLE duos ADD COLUMN fit TEXT;
-- Set when a person read the report and agreed with it. Later matches see the reason for six months.
ALTER TABLE reports ADD COLUMN upheld_at INTEGER;
