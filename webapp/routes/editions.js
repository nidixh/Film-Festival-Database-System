const express = require("express");
const { query } = require("../db");

const router = express.Router();

function safeInt(n, fallback) {
  const x = Number(n);
  return Number.isFinite(x) ? x : fallback;
}

router.get("/", async (req, res, next) => {
  try {
    const yearRaw = (req.query.year || "").trim();
    const festival = (req.query.festival || "").trim();

    const page = Math.max(1, safeInt(req.query.page, 1));
    const pageSizeCandidate = safeInt(req.query.pageSize, 10);
    const pageSize = [5, 10, 20, 30].includes(pageSizeCandidate) ? pageSizeCandidate : 10;

    const filters = [];
    const params = [];

    if (yearRaw) {
      const year = safeInt(yearRaw, NaN);
      if (Number.isFinite(year)) {
        filters.push("fe.year_event = ?");
        params.push(year);
      }
    }

    if (festival) {
      filters.push("f.festival_name LIKE ?");
      params.push(`%${festival}%`);
    }

    const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";

    const count = await query(
      `SELECT COUNT(*) AS n
       FROM FestivalEdition fe
       JOIN Festival f ON f.festival_id = fe.festival_id
       ${where}`,
      params
    );

    const total = Number(count[0]?.n || 0);
    const pages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, pages);
    const offset = (safePage - 1) * pageSize;

    const rows = await query(
      `SELECT fe.event_id, fe.year_event, f.festival_name
       FROM FestivalEdition fe
       JOIN Festival f ON f.festival_id = fe.festival_id
       ${where}
       ORDER BY fe.year_event DESC, f.festival_name
       LIMIT ${pageSize} OFFSET ${offset}`,
      params
    );

    res.render("editions/index", {
      title: "Festival Editions Explorer",
      year: yearRaw,
      festival,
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

router.get("/:event_id", async (req, res, next) => {
  try {
    const eventId = Number(req.params.event_id);
    if (!Number.isFinite(eventId)) return res.status(400).send("Bad event id");

    const editionRows = await query(
      `SELECT fe.event_id, fe.year_event, f.festival_name
       FROM FestivalEdition fe
       JOIN Festival f ON f.festival_id = fe.festival_id
       WHERE fe.event_id = ?`,
      [eventId]
    );

    if (editionRows.length === 0) return res.status(404).send("Edition not found");
    const edition = editionRows[0];

    const films = await query(
      `SELECT fi.film_id, fi.title_va, fi.year_production
       FROM EventFilm ef
       JOIN Film fi ON fi.film_id = ef.film_id
       WHERE ef.event_id = ?
       ORDER BY fi.title_va`,
      [eventId]
    );

    res.render("editions/detail", {
      title: `Edition ${eventId}`,
      edition,
      films,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
