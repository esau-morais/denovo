-- The in-game name a player showed instead of their Discord. NULL means they showed their Discord.
ALTER TABLE duos ADD COLUMN a_name TEXT;
ALTER TABLE duos ADD COLUMN b_name TEXT;
ALTER TABLE duos ADD COLUMN via_name TEXT;
ALTER TABLE invites ADD COLUMN name TEXT;
