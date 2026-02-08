const express = require("express");
const { query } = require("../db");
const RQS = require("../rqQueries");

const router = express.Router();

function safeInt(n, fallback) {
  const x = Number(n);
  return Number.isFinite(x) ? x : fallback;
}

router.get("/", (req, res) => {
  res.render("rqs/index", {
    title: "Research Questions (RQ1–RQ10)",
    rqs: RQS,
  });
});

router.get("/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const rq = RQS.find((x) => x.id === id);
    if (!rq) return res.status(404).send("RQ not found");

    let rows = [];
    let meta = {};

    if (rq.id === 6) {
      const year = safeInt(req.query.year, 2021);
      const safeYear = Math.min(2021, Math.max(2009, year));
      meta.year = safeYear;
      rows = await query(rq.sqlYear, [safeYear]);
    } else {
      rows = await query(rq.sql);
    }

    res.render("rqs/detail", {
      title: rq.title,
      rq,
      rows,
      meta,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
