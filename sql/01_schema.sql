-- sql/01_schema.sql
-- Cinando festival programming database (final schema)
-- MySQL 8.0 / InnoDB

CREATE DATABASE IF NOT EXISTS cinando_festivals
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_0900_ai_ci;

USE cinando_festivals;

-- Drop in dependency order so reruns work
DROP TABLE IF EXISTS FilmRoleCount;
DROP TABLE IF EXISTS FilmLanguage;
DROP TABLE IF EXISTS FilmGenre;
DROP TABLE IF EXISTS FilmCountry;
DROP TABLE IF EXISTS EventFilm;
DROP TABLE IF EXISTS Language;
DROP TABLE IF EXISTS Genre;
DROP TABLE IF EXISTS Country;
DROP TABLE IF EXISTS Film;
DROP TABLE IF EXISTS FestivalEdition;
DROP TABLE IF EXISTS Festival;

CREATE TABLE Festival (
  festival_id INT AUTO_INCREMENT PRIMARY KEY,
  festival_name VARCHAR(255) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE FestivalEdition (
  event_id BIGINT PRIMARY KEY,
  festival_id INT NOT NULL,
  year_event INT NOT NULL,
  event_label VARCHAR(255) NOT NULL,
  event_country VARCHAR(255) NOT NULL,
  ab_flag VARCHAR(10) NULL,
  CONSTRAINT fk_event_festival
    FOREIGN KEY (festival_id) REFERENCES Festival(festival_id)
) ENGINE=InnoDB;

CREATE TABLE Film (
  film_id BIGINT PRIMARY KEY,
  title_va VARCHAR(500) NOT NULL,
  title_vo VARCHAR(500) NULL,
  year_production INT NULL,
  duration_minutes INT NULL
) ENGINE=InnoDB;

CREATE TABLE Country (
  country_id INT AUTO_INCREMENT PRIMARY KEY,
  country_name VARCHAR(255) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE Genre (
  genre_id INT AUTO_INCREMENT PRIMARY KEY,
  genre_name VARCHAR(255) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE Language (
  language_id INT AUTO_INCREMENT PRIMARY KEY,
  language_name VARCHAR(255) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE EventFilm (
  event_id BIGINT NOT NULL,
  film_id BIGINT NOT NULL,
  PRIMARY KEY (event_id, film_id),
  CONSTRAINT fk_eventfilm_event
    FOREIGN KEY (event_id) REFERENCES FestivalEdition(event_id),
  CONSTRAINT fk_eventfilm_film
    FOREIGN KEY (film_id) REFERENCES Film(film_id)
) ENGINE=InnoDB;

CREATE TABLE FilmCountry (
  film_id BIGINT NOT NULL,
  country_id INT NOT NULL,
  no_order INT NULL,
  PRIMARY KEY (film_id, country_id),
  CONSTRAINT fk_filmcountry_film
    FOREIGN KEY (film_id) REFERENCES Film(film_id),
  CONSTRAINT fk_filmcountry_country
    FOREIGN KEY (country_id) REFERENCES Country(country_id)
) ENGINE=InnoDB;

CREATE TABLE FilmGenre (
  film_id BIGINT NOT NULL,
  genre_id INT NOT NULL,
  no_order INT NULL,
  PRIMARY KEY (film_id, genre_id),
  CONSTRAINT fk_filmgenre_film
    FOREIGN KEY (film_id) REFERENCES Film(film_id),
  CONSTRAINT fk_filmgenre_genre
    FOREIGN KEY (genre_id) REFERENCES Genre(genre_id)
) ENGINE=InnoDB;

CREATE TABLE FilmLanguage (
  film_id BIGINT NOT NULL,
  language_id INT NOT NULL,
  no_order INT NULL,
  PRIMARY KEY (film_id, language_id),
  CONSTRAINT fk_filmlanguage_film
    FOREIGN KEY (film_id) REFERENCES Film(film_id),
  CONSTRAINT fk_filmlanguage_language
    FOREIGN KEY (language_id) REFERENCES Language(language_id)
) ENGINE=InnoDB;

CREATE TABLE FilmRoleCount (
  film_id BIGINT NOT NULL,
  role_type VARCHAR(50) NOT NULL,
  gender_kind VARCHAR(20) NOT NULL,
  person_count INT NOT NULL,
  PRIMARY KEY (film_id, role_type, gender_kind),
  CONSTRAINT fk_filmrolecount_film
    FOREIGN KEY (film_id) REFERENCES Film(film_id)
) ENGINE=InnoDB;

-- Helpful indexes (speed up query stage)
CREATE INDEX idx_eventfilm_film ON EventFilm (film_id);
CREATE INDEX idx_filmcountry_country ON FilmCountry (country_id);
CREATE INDEX idx_filmgenre_genre ON FilmGenre (genre_id);
CREATE INDEX idx_filmlanguage_language ON FilmLanguage (language_id);
CREATE INDEX idx_festivaledition_year ON FestivalEdition (year_event);
