-- sql/02_load.sql
-- Staging import + transformation into final tables
-- Assumes CSVs are in: C:/Year 3 Sem 1/ADV DATABASES/Midterm/data/

USE cinando_festivals;

-- -----------------------
-- A) Create staging tables
-- -----------------------

DROP TABLE IF EXISTS stg_festivals_films;
CREATE TABLE stg_festivals_films (
  EventID_VZ BIGINT,
  refFilm BIGINT,
  TitleVO VARCHAR(500),
  TitleVA VARCHAR(500),
  YearOfProduction VARCHAR(20),
  Duration VARCHAR(20),
  LibelleEvent_NEW_VZ VARCHAR(255),
  libelleFestival_NEW_VZ VARCHAR(255),
  YearEvent VARCHAR(20),
  txtCountryEvent_VZ VARCHAR(255),
  ab VARCHAR(10),
  ncountries VARCHAR(20),
  ngens VARCHAR(20),
  nlangs VARCHAR(20),
  nroles VARCHAR(20)
) ENGINE=InnoDB;

DROP TABLE IF EXISTS stg_filmcountry;
CREATE TABLE stg_filmcountry (
  refFilm BIGINT,
  txtKind VARCHAR(255),
  NoOrder VARCHAR(20)
) ENGINE=InnoDB;

DROP TABLE IF EXISTS stg_filmgen;
CREATE TABLE stg_filmgen (
  refFilm BIGINT,
  txtKind VARCHAR(255),
  NoOrder VARCHAR(20)
) ENGINE=InnoDB;

DROP TABLE IF EXISTS stg_filmlang;
CREATE TABLE stg_filmlang (
  refFilm BIGINT,
  txtKind VARCHAR(255),
  NoOrder VARCHAR(20)
) ENGINE=InnoDB;

DROP TABLE IF EXISTS stg_filmrole;
CREATE TABLE stg_filmrole (
  refFilm BIGINT,
  txtRole VARCHAR(50),
  txtKind VARCHAR(20)
) ENGINE=InnoDB;

-- -----------------------
-- B) Load CSVs into staging
-- -----------------------
-- Note: festivals_films.csv uses Windows line endings in this lab upload
LOAD DATA LOCAL INFILE 'C:/Year 3 Sem 1/ADV DATABASES/Midterm/data/festivals_films.csv'
INTO TABLE stg_festivals_films
FIELDS TERMINATED BY ','
OPTIONALLY ENCLOSED BY '"'
ESCAPED BY '"'
LINES TERMINATED BY '\r\n'
IGNORE 1 LINES;

-- Remaining files use Unix line endings
LOAD DATA LOCAL INFILE 'C:/Year 3 Sem 1/ADV DATABASES/Midterm/data/filmcountry.csv'
INTO TABLE stg_filmcountry
FIELDS TERMINATED BY ','
OPTIONALLY ENCLOSED BY '"'
ESCAPED BY '"'
LINES TERMINATED BY '\n'
IGNORE 1 LINES;

LOAD DATA LOCAL INFILE 'C:/Year 3 Sem 1/ADV DATABASES/Midterm/data/filmgen.csv'
INTO TABLE stg_filmgen
FIELDS TERMINATED BY ','
OPTIONALLY ENCLOSED BY '"'
ESCAPED BY '"'
LINES TERMINATED BY '\n'
IGNORE 1 LINES;

LOAD DATA LOCAL INFILE 'C:/Year 3 Sem 1/ADV DATABASES/Midterm/data/filmlang.csv'
INTO TABLE stg_filmlang
FIELDS TERMINATED BY ','
OPTIONALLY ENCLOSED BY '"'
ESCAPED BY '"'
LINES TERMINATED BY '\n'
IGNORE 1 LINES;

LOAD DATA LOCAL INFILE 'C:/Year 3 Sem 1/ADV DATABASES/Midterm/data/filmrole.csv'
INTO TABLE stg_filmrole
FIELDS TERMINATED BY ','
OPTIONALLY ENCLOSED BY '"'
ESCAPED BY '"'
LINES TERMINATED BY '\n'
IGNORE 1 LINES;

-- -----------------------
-- C) Populate final tables
-- -----------------------

-- Festivals
INSERT INTO Festival (festival_name)
SELECT DISTINCT libelleFestival_NEW_VZ
FROM stg_festivals_films
WHERE libelleFestival_NEW_VZ IS NOT NULL
  AND libelleFestival_NEW_VZ <> '';

-- Festival editions/events
INSERT INTO FestivalEdition (event_id, festival_id, year_event, event_label, event_country, ab_flag)
SELECT DISTINCT
  s.EventID_VZ AS event_id,
  f.festival_id,
  CAST(s.YearEvent AS UNSIGNED) AS year_event,
  s.LibelleEvent_NEW_VZ AS event_label,
  s.txtCountryEvent_VZ AS event_country,
  s.ab AS ab_flag
FROM stg_festivals_films s
JOIN Festival f
  ON f.festival_name = s.libelleFestival_NEW_VZ
WHERE s.EventID_VZ IS NOT NULL;

-- Films (convert 'NA' to NULL using NULLIF; +0 safely casts numeric strings to INT)
INSERT INTO Film (film_id, title_va, title_vo, year_production, duration_minutes)
SELECT DISTINCT
  s.refFilm AS film_id,
  s.TitleVA AS title_va,
  NULLIF(s.TitleVO, '') AS title_vo,
  NULLIF(s.YearOfProduction, 'NA') + 0 AS year_production,
  NULLIF(s.Duration, 'NA') + 0 AS duration_minutes
FROM stg_festivals_films s
WHERE s.refFilm IS NOT NULL;

-- Core programming link (dedupe via PK)
INSERT IGNORE INTO EventFilm (event_id, film_id)
SELECT s.EventID_VZ, s.refFilm
FROM stg_festivals_films s
WHERE s.EventID_VZ IS NOT NULL AND s.refFilm IS NOT NULL;

-- Countries + FilmCountry
INSERT INTO Country (country_name)
SELECT DISTINCT txtKind
FROM stg_filmcountry
WHERE txtKind IS NOT NULL AND txtKind <> '';

INSERT IGNORE INTO FilmCountry (film_id, country_id, no_order)
SELECT
  s.refFilm AS film_id,
  c.country_id,
  NULLIF(s.NoOrder, 'NA') + 0 AS no_order
FROM stg_filmcountry s
JOIN Country c ON c.country_name = s.txtKind
JOIN Film f ON f.film_id = s.refFilm;

-- Genres + FilmGenre
INSERT INTO Genre (genre_name)
SELECT DISTINCT txtKind
FROM stg_filmgen
WHERE txtKind IS NOT NULL AND txtKind <> '';

INSERT IGNORE INTO FilmGenre (film_id, genre_id, no_order)
SELECT
  s.refFilm AS film_id,
  g.genre_id,
  NULLIF(s.NoOrder, 'NA') + 0 AS no_order
FROM stg_filmgen s
JOIN Genre g ON g.genre_name = s.txtKind
JOIN Film f ON f.film_id = s.refFilm;

-- Languages + FilmLanguage
INSERT INTO Language (language_name)
SELECT DISTINCT txtKind
FROM stg_filmlang
WHERE txtKind IS NOT NULL AND txtKind <> '';

INSERT IGNORE INTO FilmLanguage (film_id, language_id, no_order)
SELECT
  s.refFilm AS film_id,
  l.language_id,
  NULLIF(s.NoOrder, 'NA') + 0 AS no_order
FROM stg_filmlang s
JOIN Language l ON l.language_name = s.txtKind
JOIN Film f ON f.film_id = s.refFilm;

-- Aggregated role counts
TRUNCATE TABLE FilmRoleCount;

INSERT INTO FilmRoleCount (film_id, role_type, gender_kind, person_count)
SELECT
  r.refFilm AS film_id,
  r.txtRole AS role_type,
  r.txtKind AS gender_kind,
  COUNT(*) AS person_count
FROM stg_filmrole r
JOIN Film f ON f.film_id = r.refFilm
WHERE r.refFilm IS NOT NULL
  AND r.txtRole IS NOT NULL AND r.txtRole <> ''
  AND r.txtKind IS NOT NULL AND r.txtKind <> ''
GROUP BY r.refFilm, r.txtRole, r.txtKind;

-- -----------------------
-- D) Basic validation (for report evidence)
-- -----------------------
SELECT 'Festival' AS table_name, COUNT(*) AS rows_cnt FROM Festival
UNION ALL SELECT 'FestivalEdition', COUNT(*) FROM FestivalEdition
UNION ALL SELECT 'Film', COUNT(*) FROM Film
UNION ALL SELECT 'EventFilm', COUNT(*) FROM EventFilm
UNION ALL SELECT 'Country', COUNT(*) FROM Country
UNION ALL SELECT 'FilmCountry', COUNT(*) FROM FilmCountry
UNION ALL SELECT 'Genre', COUNT(*) FROM Genre
UNION ALL SELECT 'FilmGenre', COUNT(*) FROM FilmGenre
UNION ALL SELECT 'Language', COUNT(*) FROM Language
UNION ALL SELECT 'FilmLanguage', COUNT(*) FROM FilmLanguage
UNION ALL SELECT 'FilmRoleCount', COUNT(*) FROM FilmRoleCount;

SELECT COUNT(*) AS eventfilm_orphan_events
FROM EventFilm ef
LEFT JOIN FestivalEdition e ON e.event_id = ef.event_id
WHERE e.event_id IS NULL;

SELECT COUNT(*) AS eventfilm_orphan_films
FROM EventFilm ef
LEFT JOIN Film f ON f.film_id = ef.film_id
WHERE f.film_id IS NULL;

SELECT
  COUNT(*) AS total_rows,
  COUNT(DISTINCT CONCAT(EventID_VZ,'-',refFilm)) AS distinct_pairs,
  (COUNT(*) - COUNT(DISTINCT CONCAT(EventID_VZ,'-',refFilm))) AS duplicates_removed
FROM stg_festivals_films;
