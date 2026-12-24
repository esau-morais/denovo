ALTER TABLE `searches` ADD `week` text DEFAULT '[]' NOT NULL;
ALTER TABLE `searches` ADD `filters` text DEFAULT '{}' NOT NULL;
ALTER TABLE `searches` ADD `platform` text;
ALTER TABLE `searches` ADD `langs` text DEFAULT '[]' NOT NULL;
-- Until the new code is live, the old code still saves the six parts of the week in `hours`. The database turns them into `week`, and the one language in `lang` into `langs`. The new code keeps the first of `langs` in `lang`, so nothing changes for a row it wrote.
CREATE TRIGGER searches_old_hours_changed AFTER UPDATE OF hours ON searches WHEN NEW.hours != '[]' BEGIN UPDATE searches SET week = (SELECT json_group_array(json(CASE value WHEN 'wd' THEN '{"days":[1,2,3,4,5],"from":8,"to":18}' WHEN 'we' THEN '{"days":[1,2,3,4,5],"from":18,"to":23}' WHEN 'wl' THEN '{"days":[0,1,2,3,4],"from":23,"to":28}' WHEN 'ed' THEN '{"days":[0,6],"from":8,"to":18}' WHEN 'ee' THEN '{"days":[0,6],"from":18,"to":23}' WHEN 'el' THEN '{"days":[5,6],"from":23,"to":28}' END)) FROM json_each(NEW.hours)) WHERE id = NEW.id; END;
CREATE TRIGGER searches_old_hours_new AFTER INSERT ON searches WHEN NEW.hours != '[]' BEGIN UPDATE searches SET hours = NEW.hours WHERE id = NEW.id; END;
CREATE TRIGGER searches_old_lang_changed AFTER UPDATE OF lang ON searches WHEN NEW.lang IS NOT json_extract(NEW.langs, '$[0]') BEGIN UPDATE searches SET langs = json_array(NEW.lang) WHERE id = NEW.id; END;
CREATE TRIGGER searches_old_lang_new AFTER INSERT ON searches WHEN NEW.lang IS NOT json_extract(NEW.langs, '$[0]') BEGIN UPDATE searches SET langs = json_array(NEW.lang) WHERE id = NEW.id; END;
UPDATE searches SET hours = hours, lang = lang;
