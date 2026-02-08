const express = require("express");
const { query } = require("../db");

const router = express.Router();

const SORT_WHITELIST = new Set(["film_id", "title_va", "year_production", "duration_minutes"]);
function safeSort(s) {
  return SORT_WHITELIST.has(s) ? s : "film_id";
}

function safeInt(n, fallback) {
  const x = Number(n);
  return Number.isFinite(x) ? x : fallback;
}

router.get("/", async (req, res, next) => {
  try {
    const q = (req.query.q || "").trim();
    const page = Math.max(1, safeInt(req.query.page, 1));
    const pageSizeCandidate = safeInt(req.query.pageSize, 10);
    const pageSize = [5, 10, 20, 30].includes(pageSizeCandidate) ? pageSizeCandidate : 10;

    const sort = safeSort(req.query.sort || "film_id");
    const dir = (req.query.dir || "asc").toLowerCase() === "desc" ? "DESC" : "ASC";

    const where = q ? "WHERE f.title_va LIKE ?" : "";
    const params = q ? [`%${q}%`] : [];

    const countRows = await query(
      `SELECT COUNT(*) AS n
       FROM Film f
       ${where}`,
      params
    );

    const total = Number(countRows[0]?.n || 0);
    const pages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, pages);
    const offset = (safePage - 1) * pageSize;

    // IMPORTANT: inject validated integers directly (avoids prepared stmt LIMIT/OFFSET issue)
    const rows = await query(
      `SELECT f.film_id, f.title_va, f.year_production, f.duration_minutes
       FROM Film f
       ${where}
       ORDER BY f.${sort} ${dir}
       LIMIT ${pageSize} OFFSET ${offset}`,
      params
    );

    res.render("films/index", {
      title: "Films Explorer",
      q,
      sort,
      dir: dir.toLowerCase(),
      page: safePage,
      pageSize,
      pages,
      total,
      rows,
    });
  } catch (err) {
    next(err);
  }
});

router.get("/:film_id", async (req, res, next) => {
  try {
    const filmId = Number(req.params.film_id);
    if (!Number.isFinite(filmId)) return res.status(400).send("Bad film id");

    const filmRows = await query(
      `SELECT film_id, title_va, year_production, duration_minutes
       FROM Film
       WHERE film_id = ?`,
      [filmId]
    );
    if (filmRows.length === 0) return res.status(404).send("Film not found");
    const film = filmRows[0];

    const countries = await query(
      `SELECT c.country_name
       FROM FilmCountry fc
       JOIN Country c ON c.country_id = fc.country_id
       WHERE fc.film_id = ?
       ORDER BY c.country_name`,
      [filmId]
    );

    const genres = await query(
      `SELECT g.genre_name
       FROM FilmGenre fg
       JOIN Genre g ON g.genre_id = fg.genre_id
       WHERE fg.film_id = ?
       ORDER BY g.genre_name`,
      [filmId]
    );

    const languages = await query(
      `SELECT l.language_name
       FROM FilmLanguage fl
       JOIN Language l ON l.language_id = fl.language_id
       WHERE fl.film_id = ?
       ORDER BY l.language_name`,
      [filmId]
    );

    const roleCounts = await query(
      `SELECT *
       FROM FilmRoleCount
       WHERE film_id = ?`,
      [filmId]
    );

    const screenings = await query(
      `SELECT fe.event_id, fe.year_event, f.festival_name
       FROM EventFilm ef
       JOIN FestivalEdition fe ON fe.event_id = ef.event_id
       JOIN Festival f ON f.festival_id = fe.festival_id
       WHERE ef.film_id = ?
       ORDER BY fe.year_event DESC, f.festival_name`,
      [filmId]
    );

    res.render("films/detail", {
      title: `Film ${filmId}`,
      film,
      countries,
      genres,
      languages,
      roleCounts,
      screenings,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
