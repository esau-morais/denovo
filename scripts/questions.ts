const day = (column: string) => `date(${column}/1000, 'unixepoch', '-3 hours')`
const NOW = '(unixepoch() * 1000)'
const yeses = (session: string) =>
  `(SELECT COUNT(*) FROM answers x WHERE x.duo_id = d.id AND x.session = ${session} AND x.again = 1)`

const sharedLang =
  '(EXISTS (SELECT 1 FROM json_each(o.langs) x JOIN json_each(me.langs) y ON x.value = y.value))'
const searchesWith = (part: string) => `COUNT(DISTINCT CASE WHEN ${part} THEN s.id END)`

export const QUESTIONS: Record<string, string> = {
  'New accounts, and how far each day got': `
    SELECT ${day('u.created_at')} AS day, COUNT(*) AS accounts, COUNT(u.adult_at) AS adults,
      SUM(EXISTS (SELECT 1 FROM duos d WHERE d.status <> 'asked' AND (d.a = u.id OR d.b = u.id))) AS with_a_duo,
      SUM(EXISTS (SELECT 1 FROM duos d WHERE (d.a = u.id OR d.b = u.id) AND ${yeses('1')} = 2)) AS with_two_yeses
    FROM users u GROUP BY day ORDER BY day DESC LIMIT 30`,

  'Pairs by game, server and hour in Sao Paulo, last 28 days': `
    SELECT game, server, CAST(strftime('%H', created_at/1000, 'unixepoch', '-3 hours') AS INTEGER) AS hour,
      SUM(source = 'queue') AS live_queue, SUM(source = 'search') AS search, SUM(source = 'invite') AS invites
    FROM duos WHERE created_at > ${NOW} - 28 * 86400000 AND source <> 'trio'
    GROUP BY game, server, hour ORDER BY COUNT(*) DESC LIMIT 40`,

  'When people with an open search say they play': `
    WITH parts AS (
      SELECT s.id, d.value AS day, p.value ->> 'from' AS start, p.value ->> 'to' AS stop
      FROM searches s, json_each(s.week) p, json_each(p.value, '$.days') d)
    SELECT s.game, s.server, ${searchesWith("s.week = '[]'")} AS any_time,
      ${searchesWith('day BETWEEN 1 AND 5 AND start < 18 AND stop > 8')} AS weekday_day,
      ${searchesWith('day BETWEEN 1 AND 5 AND start < 23 AND stop > 18')} AS weekday_evening,
      ${searchesWith('day BETWEEN 0 AND 4 AND stop > 23')} AS weekday_night,
      ${searchesWith('day IN (0, 6) AND start < 18 AND stop > 8')} AS weekend_day,
      ${searchesWith('day IN (0, 6) AND start < 23 AND stop > 18')} AS weekend_evening,
      ${searchesWith('day IN (5, 6) AND stop > 23')} AS weekend_night, COUNT(DISTINCT s.id) AS searches
    FROM searches s LEFT JOIN parts ON parts.id = s.id WHERE s.expires_at > ${NOW}
    GROUP BY s.game, s.server ORDER BY searches DESC`,

  'Which choice leaves an open search with nobody': `
    WITH open AS (SELECT * FROM searches WHERE expires_at > ${NOW}),
    near AS (
      SELECT me.id, me.game, me.server, COUNT(o.id) AS room,
        TOTAL(${sharedLang}) AS lang,
        TOTAL(${sharedLang} AND (o.mode = me.mode OR 'any' IN (o.mode, me.mode))) AS mode,
        TOTAL(${sharedLang} AND (o.mode = me.mode OR 'any' IN (o.mode, me.mode))
          AND (o.rank IS NULL OR me.rank IS NULL OR ABS(o.rank - me.rank) <= 5)) AS rank
      FROM open me LEFT JOIN open o ON o.game = me.game AND o.server = me.server AND o.user_id <> me.user_id
      GROUP BY me.id)
    SELECT game, server, COUNT(*) AS searches, SUM(room = 0) AS nobody_on_the_server,
      SUM(room > 0 AND lang = 0) AS lost_by_language, SUM(lang > 0 AND mode = 0) AS lost_by_mode,
      SUM(mode > 0 AND rank = 0) AS lost_by_rank, SUM(rank > 0) AS someone_left
    FROM near GROUP BY game, server ORDER BY searches DESC`,

  'How long until someone says yes to a request, in hours': `
    WITH t AS (
      SELECT k.game, (d.created_at - k.created_at) / 3600000.0 AS h FROM asks k
      JOIN duos d ON d.a = k.a AND d.b = k.b AND d.game = k.game AND d.source = 'search' AND d.created_at >= k.created_at
      WHERE k.status = 'yes'),
    r AS (SELECT *, ROW_NUMBER() OVER (PARTITION BY game ORDER BY h) AS n, COUNT(*) OVER (PARTITION BY game) AS total FROM t)
    SELECT game, MAX(total) AS pairs, ROUND(AVG(h), 1) AS median_hours FROM r
    WHERE n IN ((total + 1) / 2, (total + 2) / 2) GROUP BY game`,

  'Requests that got an answer in time, with and without notifications': `
    SELECT EXISTS (SELECT 1 FROM push p WHERE p.user_id = k.turn) AS has_notifications, COUNT(*) AS requests,
      SUM(k.status IN ('yes', 'no')) AS answered, SUM(k.status = 'open') AS ran_out
    FROM asks k WHERE k.status IN ('yes', 'no', 'open') AND (k.status <> 'open' OR k.until < ${NOW})
    GROUP BY has_notifications`,

  'Do pairs last, by how they met': `
    SELECT d.source, d.game, COUNT(*) AS pairs,
      SUM((SELECT COUNT(*) FROM answers x WHERE x.duo_id = d.id AND x.session = 1) = 2) AS both_answered,
      SUM(${yeses('1')} = 2) AS two_yeses,
      SUM(d.session >= 2) AS played_again, SUM(d.session >= 3) AS played_three_times
    FROM duos d WHERE d.source <> 'trio' AND d.created_at < ${NOW} - 86400000
    GROUP BY d.source, d.game ORDER BY pairs DESC`,

  'What brings an account its first duo': `
    SELECT first, COUNT(*) AS accounts FROM (
      SELECT COALESCE((SELECT d.source FROM duos d WHERE (d.a = u.id OR d.b = u.id) AND d.status <> 'asked'
        ORDER BY d.created_at LIMIT 1), 'no duo yet') AS first FROM users u)
    GROUP BY first ORDER BY accounts DESC`,

  'Accounts that did something a week or more after they joined': `
    SELECT strftime('%Y-%W', u.created_at/1000, 'unixepoch', '-3 hours') AS joined_in_week, COUNT(*) AS accounts,
      SUM(MAX(COALESCE(u.seen_at, 0),
        COALESCE((SELECT MAX(s.seen_at) FROM searches s WHERE s.user_id = u.id), 0),
        COALESCE((SELECT MAX(d.created_at) FROM duos d WHERE d.a = u.id), 0),
        COALESCE((SELECT MAX(d.created_at) FROM duos d WHERE d.b = u.id), 0),
        COALESCE((SELECT MAX(x.created_at) FROM duos d JOIN answers x ON x.duo_id = d.id AND x.user_id = u.id
          WHERE d.a = u.id OR d.b = u.id), 0)
      ) > u.created_at + 7 * 86400000) AS came_back
    FROM users u WHERE u.created_at < ${NOW} - 7 * 86400000 GROUP BY joined_in_week ORDER BY joined_in_week DESC LIMIT 12`,
}
