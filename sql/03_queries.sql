-- sql/03_queries.sql
-- CM3010 Advanced Databases (Cinando)
-- Final Research Questions (RQ1–RQ10)
-- MySQL 8.0+ (CTEs + window functions)
--
-- How to run neatly in mysql:
--   USE cinando_festivals;
--   pager less -S
--   \. /home/coder/project/sql/03_queries.sql
--
-- Notes:
-- - RQ7 uses a clean production year range to avoid bad outliers (e.g., 67, 2108).
-- - RQ9 outputs a completeness rate (decimal) but includes counts for context.
-- - RQ10 counts changes (integer).

USE cinando_festivals;

-- ---------------------------
-- Parameters (change if needed)
-- ---------------------------
SET @min_year_for_prod = 1888;
SET @max_year_for_prod = 2025;
SET @min_years_for_series = 3;

-- =========================================================
-- RQ1: Which festival editions (2009–2021) programme the largest number of distinct films?
-- =========================================================
SELECT 'RQ1' AS rq;

SELECT
  e.year_event,
  f.festival_name,
  e.event_id,
  e.event_label,
  COUNT(DISTINCT ef.film_id) AS distinct_films_programmed
FROM FestivalEdition e
JOIN Festival f ON f.festival_id = e.festival_id
JOIN EventFilm ef ON ef.event_id = e.event_id
GROUP BY e.year_event, f.festival_name, e.event_id, e.event_label
ORDER BY distinct_films_programmed DESC, e.year_event DESC, f.festival_name
LIMIT 30;

-- =========================================================
-- RQ2: Which films appear in the largest number of distinct festivals?
-- =========================================================
SELECT 'RQ2' AS rq;

WITH film_festivals AS (
  SELECT DISTINCT
    ef.film_id,
    e.festival_id
  FROM EventFilm ef
  JOIN FestivalEdition e ON e.event_id = ef.event_id
)
SELECT
  ff.film_id,
  fm.title_va,
  COUNT(*) AS distinct_festivals
FROM film_festivals ff
JOIN Film fm ON fm.film_id = ff.film_id
GROUP BY ff.film_id, fm.title_va
ORDER BY distinct_festivals DESC, ff.film_id
LIMIT 50;

-- =========================================================
-- RQ3: Which festival editions represent the largest number of distinct production countries
--      across their programmed films?
-- =========================================================
SELECT 'RQ3' AS rq;

WITH edition_films AS (
  SELECT DISTINCT
    e.event_id,
    e.year_event,
    e.festival_id,
    ef.film_id
  FROM FestivalEdition e
  JOIN EventFilm ef ON ef.event_id = e.event_id
)
SELECT
  ed.year_event,
  f.festival_name,
  ed.event_id,
  COUNT(DISTINCT ed.film_id) AS programme_films,
  COUNT(DISTINCT fc.country_id) AS distinct_production_countries
FROM edition_films ed
JOIN Festival f ON f.festival_id = ed.festival_id
LEFT JOIN FilmCountry fc ON fc.film_id = ed.film_id
GROUP BY ed.year_event, f.festival_name, ed.event_id
ORDER BY distinct_production_countries DESC, programme_films DESC, ed.year_event DESC
LIMIT 30;

-- =========================================================
-- RQ4: Which festival editions include the largest number of co-production films
--      (films with >=2 production countries)?
-- =========================================================
SELECT 'RQ4' AS rq;

WITH copro_films AS (
  SELECT film_id
  FROM FilmCountry
  GROUP BY film_id
  HAVING COUNT(DISTINCT country_id) >= 2
)
SELECT
  e.year_event,
  f.festival_name,
  e.event_id,
  COUNT(DISTINCT ef.film_id) AS programme_films,
  COUNT(DISTINCT CASE WHEN cf.film_id IS NOT NULL THEN ef.film_id END) AS coproduction_films
FROM FestivalEdition e
JOIN Festival f ON f.festival_id = e.festival_id
JOIN EventFilm ef ON ef.event_id = e.event_id
LEFT JOIN copro_films cf ON cf.film_id = ef.film_id
GROUP BY e.year_event, f.festival_name, e.event_id
ORDER BY coproduction_films DESC, programme_films DESC, e.year_event DESC
LIMIT 30;

-- =========================================================
-- RQ5: Which festival editions include the largest number of multilingual films
--      (films with >=2 languages)?
-- =========================================================
SELECT 'RQ5' AS rq;

WITH multi_films AS (
  SELECT film_id
  FROM FilmLanguage
  GROUP BY film_id
  HAVING COUNT(DISTINCT language_id) >= 2
)
SELECT
  e.year_event,
  f.festival_name,
  e.event_id,
  COUNT(DISTINCT ef.film_id) AS programme_films,
  COUNT(DISTINCT CASE WHEN mf.film_id IS NOT NULL THEN ef.film_id END) AS multilingual_films
FROM FestivalEdition e
JOIN Festival f ON f.festival_id = e.festival_id
JOIN EventFilm ef ON ef.event_id = e.event_id
LEFT JOIN multi_films mf ON mf.film_id = ef.film_id
GROUP BY e.year_event, f.festival_name, e.event_id
ORDER BY multilingual_films DESC, programme_films DESC, e.year_event DESC
LIMIT 30;

-- =========================================================
-- RQ6: Which pairs of festivals have the largest film overlap within the same year
--      (shared programmed films in the same calendar year)?
-- =========================================================
SELECT 'RQ6' AS rq;

WITH festival_year_film AS (
  SELECT DISTINCT
    e.year_event,
    e.festival_id,
    ef.film_id
  FROM FestivalEdition e
  JOIN EventFilm ef ON ef.event_id = e.event_id
),
pairs AS (
  SELECT
    a.year_event,
    a.festival_id AS fest_a,
    b.festival_id AS fest_b,
    COUNT(DISTINCT a.film_id) AS shared_films
  FROM festival_year_film a
  JOIN festival_year_film b
    ON a.year_event = b.year_event
   AND a.film_id = b.film_id
   AND a.festival_id < b.festival_id
  GROUP BY a.year_event, a.festival_id, b.festival_id
)
SELECT
  p.year_event,
  fa.festival_name AS festival_a,
  fb.festival_name AS festival_b,
  p.shared_films
FROM pairs p
JOIN Festival fa ON fa.festival_id = p.fest_a
JOIN Festival fb ON fb.festival_id = p.fest_b
ORDER BY p.shared_films DESC, p.year_event DESC
LIMIT 30;

-- =========================================================
-- RQ7 (metric): Which festivals programme relatively older films, measured by the average
--              programme age gap (edition year - film production year), excluding implausible years?
-- =========================================================
SELECT 'RQ7' AS rq;

WITH programme AS (
  SELECT DISTINCT
    e.festival_id,
    e.year_event,
    ef.film_id
  FROM FestivalEdition e
  JOIN EventFilm ef ON ef.event_id = e.event_id
),
gaps AS (
  SELECT
    p.festival_id,
    p.film_id,
    p.year_event,
    fm.year_production,
    (p.year_event - fm.year_production) AS age_gap
  FROM programme p
  JOIN Film fm ON fm.film_id = p.film_id
  WHERE fm.year_production BETWEEN @min_year_for_prod AND @max_year_for_prod
    AND p.year_event BETWEEN 2009 AND 2021
    AND (p.year_event - fm.year_production) BETWEEN 0 AND 150
)
SELECT
  f.festival_name,
  COUNT(DISTINCT g.film_id) AS films_included,
  ROUND(AVG(g.age_gap), 2) AS avg_programme_age_gap_years,
  MIN(g.age_gap) AS min_gap,
  MAX(g.age_gap) AS max_gap
FROM gaps g
JOIN Festival f ON f.festival_id = g.festival_id
GROUP BY f.festival_name
ORDER BY avg_programme_age_gap_years DESC, films_included DESC
LIMIT 30;

-- =========================================================
-- RQ8: Which festivals have the longest continuous run of years present in the dataset (2009–2021)?
-- =========================================================
SELECT 'RQ8' AS rq;

WITH fest_years AS (
  SELECT DISTINCT
    festival_id,
    year_event
  FROM FestivalEdition
  WHERE year_event BETWEEN 2009 AND 2021
),
ordered AS (
  SELECT
    festival_id,
    year_event,
    ROW_NUMBER() OVER (PARTITION BY festival_id ORDER BY year_event) AS rn
  FROM fest_years
),
islands AS (
  SELECT
    festival_id,
    (year_event - rn) AS grp_key,
    MIN(year_event) AS start_year,
    MAX(year_event) AS end_year,
    COUNT(*) AS streak_length
  FROM ordered
  GROUP BY festival_id, grp_key
),
best AS (
  SELECT
    i.*,
    ROW_NUMBER() OVER (
      PARTITION BY i.festival_id
      ORDER BY i.streak_length DESC, i.end_year DESC
    ) AS pick1
  FROM islands i
)
SELECT
  f.festival_name,
  b.streak_length AS longest_consecutive_years,
  b.start_year,
  b.end_year
FROM best b
JOIN Festival f ON f.festival_id = b.festival_id
WHERE b.pick1 = 1
ORDER BY longest_consecutive_years DESC, end_year DESC
LIMIT 30;

-- =========================================================
-- RQ9 (metric): Which festival editions have the highest metadata completeness rate?
-- Completeness = film has at least one country row, one genre row, one language row,
-- and at least one Director/Producer role count entry.
-- Output includes counts + rate for context.
-- =========================================================
SELECT 'RQ9' AS rq;

WITH edition_films AS (
  SELECT DISTINCT
    e.event_id,
    e.year_event,
    e.festival_id,
    ef.film_id
  FROM FestivalEdition e
  JOIN EventFilm ef ON ef.event_id = e.event_id
),
flags AS (
  SELECT
    ef.event_id,
    ef.film_id,
    CASE WHEN EXISTS (SELECT 1 FROM FilmCountry  fc WHERE fc.film_id = ef.film_id) THEN 1 ELSE 0 END AS has_country,
    CASE WHEN EXISTS (SELECT 1 FROM FilmGenre    fg WHERE fg.film_id = ef.film_id) THEN 1 ELSE 0 END AS has_genre,
    CASE WHEN EXISTS (SELECT 1 FROM FilmLanguage fl WHERE fl.film_id = ef.film_id) THEN 1 ELSE 0 END AS has_language,
    CASE WHEN EXISTS (
      SELECT 1
      FROM FilmRoleCount frc
      WHERE frc.film_id = ef.film_id
        AND frc.role_type IN ('Director','Producer')
    ) THEN 1 ELSE 0 END AS has_roles
  FROM edition_films ef
),
scored AS (
  SELECT
    e.event_id,
    e.year_event,
    e.festival_id,
    COUNT(*) AS programme_films,
    SUM(CASE WHEN (has_country=1 AND has_genre=1 AND has_language=1 AND has_roles=1) THEN 1 ELSE 0 END) AS complete_films
  FROM flags x
  JOIN FestivalEdition e ON e.event_id = x.event_id
  GROUP BY e.event_id, e.year_event, e.festival_id
)
SELECT
  s.year_event,
  f.festival_name,
  s.event_id,
  s.programme_films,
  s.complete_films,
  ROUND(s.complete_films / NULLIF(s.programme_films,0), 4) AS completeness_rate
FROM scored s
JOIN Festival f ON f.festival_id = s.festival_id
ORDER BY completeness_rate DESC, s.programme_films DESC, s.year_event DESC
LIMIT 30;

-- =========================================================
-- RQ10 (metric): Which festivals show the greatest year-to-year volatility in their top genre?
-- Volatility = number of times the top genre changes from one year to the next.
-- =========================================================
SELECT 'RQ10' AS rq;

WITH festival_year_film AS (
  SELECT DISTINCT
    e.festival_id,
    e.year_event,
    ef.film_id
  FROM FestivalEdition e
  JOIN EventFilm ef ON ef.event_id = e.event_id
  WHERE e.year_event BETWEEN 2009 AND 2021
),
festival_year_genre_counts AS (
  SELECT
    fy.festival_id,
    fy.year_event,
    fg.genre_id,
    COUNT(DISTINCT fy.film_id) AS film_cnt
  FROM festival_year_film fy
  JOIN FilmGenre fg ON fg.film_id = fy.film_id
  GROUP BY fy.festival_id, fy.year_event, fg.genre_id
),
top_genre_per_year AS (
  SELECT
    festival_id,
    year_event,
    genre_id,
    film_cnt,
    ROW_NUMBER() OVER (
      PARTITION BY festival_id, year_event
      ORDER BY film_cnt DESC, genre_id ASC
    ) AS rn
  FROM festival_year_genre_counts
),
series AS (
  SELECT
    t.festival_id,
    t.year_event,
    t.genre_id,
    LAG(t.genre_id) OVER (PARTITION BY t.festival_id ORDER BY t.year_event) AS prev_genre
  FROM top_genre_per_year t
  WHERE t.rn = 1
),
years_per_festival AS (
  SELECT festival_id, COUNT(*) AS years_cnt
  FROM series
  GROUP BY festival_id
),
changes AS (
  SELECT
    festival_id,
    SUM(CASE WHEN prev_genre IS NULL THEN 0 WHEN genre_id <> prev_genre THEN 1 ELSE 0 END) AS top_genre_changes
  FROM series
  GROUP BY festival_id
)
SELECT
  f.festival_name,
  y.years_cnt,
  c.top_genre_changes
FROM years_per_festival y
JOIN changes c ON c.festival_id = y.festival_id
JOIN Festival f ON f.festival_id = y.festival_id
WHERE y.years_cnt >= @min_years_for_series
ORDER BY c.top_genre_changes DESC, y.years_cnt DESC
LIMIT 30;
