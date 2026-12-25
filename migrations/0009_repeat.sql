ALTER TABLE `reports` ADD `repeat` integer DEFAULT false NOT NULL;
UPDATE reports SET repeat = 1 WHERE cleared = 0 AND EXISTS (SELECT 1 FROM reports AS earlier WHERE earlier.reporter = reports.reporter AND earlier.target = reports.target AND earlier.cleared = 1 AND earlier.upheld_at IS NULL AND (reports.reason != 'minor' OR earlier.reason = 'minor'));
