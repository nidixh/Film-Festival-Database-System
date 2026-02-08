/**
 * rqQueries.js
 * One runnable SQL query per RQ.
 */

module.exports = [
  /**
   * RQ1: Top festival editions by number of distinct films programmed
   */
  {
    id: 1,
    title: "RQ1",
    description:
      "Which festival editions (2009–2021) programme the largest number of distinct films?",
    sql: `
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
      LIMIT 30
    `.trim(),
  },

  /**
   * RQ2: Films with the widest cross-festival reach (distinct festivals)
   */
  {
    id: 2,
    title: "RQ2",
    description:
      "Which films appear in the largest number of distinct festivals?",
    sql: `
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
      LIMIT 50
    `.trim(),
  },

  /**
   * RQ3: Editions with the highest production-country diversity
   */
  {
    id: 3,
    title: "RQ3",
    description:
      "Which festival editions represent the largest number of distinct production countries across their programmed films?",
    sql: `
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
      LIMIT 30
    `.trim(),
  },

  /**
   * RQ4: Editions with the most co-productions (films with >= 2 production countries)
   */
  {
    id: 4,
    title: "RQ4",
    description:
      "Which festival editions include the largest number of co-production films (films with ≥2 production countries)?",
    sql: `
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
      LIMIT 30
    `.trim(),
  },

  /**
   * RQ5: Editions with the most multilingual films (films with >= 2 languages)
   */
  {
    id: 5,
    title: "RQ5",
    description:
      "Which festival editions include the largest number of multilingual films (films with ≥2 languages)?",
    sql: `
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
      LIMIT 30
    `.trim(),
  },

  /**
   * RQ6: Festival pairs with largest overlap within the same calendar year
   * Run per-year to avoid proxy timeouts (uses sqlYear, not sql)
   */
  {
    id: 6,
    title: "RQ6",
    description:
      "Which pairs of festivals have the largest film overlap within the same year (shared programmed films in the same calendar year)?",
    // Run PER YEAR
    sqlYear: `
      WITH festival_year_film AS (
        SELECT e.festival_id, ef.film_id
        FROM FestivalEdition e
        JOIN EventFilm ef ON ef.event_id = e.event_id
        WHERE e.year_event = ?
        GROUP BY e.festival_id, ef.film_id
      ),
      multi AS (
        SELECT film_id
        FROM festival_year_film
        GROUP BY film_id
        HAVING COUNT(*) >= 2
      ),
      fyf2 AS (
        SELECT f.*
        FROM festival_year_film f
        JOIN multi m ON m.film_id = f.film_id
      ),
      pairs AS (
        SELECT
          a.festival_id AS fest_a,
          b.festival_id AS fest_b,
          COUNT(*) AS shared_films
        FROM fyf2 a
        JOIN fyf2 b
          ON a.film_id = b.film_id
         AND a.festival_id < b.festival_id
        GROUP BY a.festival_id, b.festival_id
      )
      SELECT
        fa.festival_name AS festival_a,
        fb.festival_name AS festival_b,
        p.shared_films
      FROM pairs p
      JOIN Festival fa ON fa.festival_id = p.fest_a
      JOIN Festival fb ON fb.festival_id = p.fest_b
      ORDER BY p.shared_films DESC
      LIMIT 30
    `.trim(),
  },

  /**
   * RQ7: Festivals that programme relatively older films (edition year - film production year)
   * Filters out implausible years / gaps.
   */
  {
    id: 7,
    title: "RQ7",
    description:
      "Which festivals programme relatively older films (edition year − film production year), excluding implausible years?",
    sql: `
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
        WHERE fm.year_production BETWEEN 1888 AND 2025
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
      LIMIT 30
    `.trim(),
  },

  /**
   * RQ8: Festivals with the longest continuous run of years in the dataset (2009–2021).
   */
  {
    id: 8,
    title: "RQ8",
    description:
      "Which festivals have the longest continuous run of years present in the dataset (2009–2021)?",
    sql: `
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
      LIMIT 30
    `.trim(),
  },

  /**
   * RQ9: Editions with the highest metadata completeness rate.
   * A film counts as "complete" if it has:
   *  - at least 1 country
   *  - at least 1 genre
   *  - at least 1 language
   *  - FilmRoleCount present for Director/Producer
   */
  {
    id: 9,
    title: "RQ9",
    description:
      "Which festival editions have the highest metadata completeness rate (country+genre+language+Director/Producer role count present)?",
    sql: `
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
      LIMIT 30
    `.trim(),
  },

  /**
   * RQ10: Festivals with the greatest year-to-year volatility in their top genre.
   * Measures volatility by counting how often the top genre changes across consecutive years.
   */
  {
    id: 10,
    title: "RQ10",
    description:
      "Which festivals show the greatest year-to-year volatility in their top genre (count of top-genre changes)?",
    sql: `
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
      WHERE y.years_cnt >= 3
      ORDER BY c.top_genre_changes DESC, y.years_cnt DESC
      LIMIT 30
    `.trim(),
  },
];
