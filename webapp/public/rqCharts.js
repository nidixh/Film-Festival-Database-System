/* public/rqCharts.js
   RQ chart renderer (Chart.js)
   - No inline JS (CSP-safe)
   - Unique chart per RQ
*/

(function () {
  function $(sel) {
    return document.querySelector(sel);
  }

  function getCssVar(name, fallback) {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }

  function truncate(s, n = 28) {
    if (s == null) return "";
    const str = String(s);
    return str.length > n ? str.slice(0, n - 1) + "…" : str;
  }

  function toNum(x) {
    const n = Number(x);
    return Number.isFinite(n) ? n : null;
  }

  function showMsg(msg) {
    const wrap = $(".chart-container");
    if (!wrap) return;
    wrap.innerHTML = `<p class="muted" style="text-align:center; padding-top:180px;">${msg}</p>`;
  }

  function topN(rows, n) {
    return rows.slice(0, Math.max(1, n));
  }

  function sortBy(rows, key, dir = "desc") {
    const d = dir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const av = toNum(a[key]) ?? -Infinity;
      const bv = toNum(b[key]) ?? -Infinity;
      return (av - bv) * d;
    });
  }

  function buildPalette() {
    const primary = getCssVar("--primary", "#FF0055");
    const secondary = getCssVar("--secondary", "#00F0FF");
    const border = getCssVar("--border", "#2d2f3d");
    const muted = getCssVar("--text-muted", "#8b8d9b");

    return {
      primary,
      secondary,
      border,
      muted,
      soft: "rgba(255,255,255,0.12)",
    };
  }

  function ensureChartJs() {
    if (!window.Chart) {
      showMsg("Chart library failed to load (Chart.js missing).");
      return false;
    }
    return true;
  }

  function readPayload() {
    // New (preferred): #rqChartPayload data attributes
    const payload = $("#rqChartPayload");
    if (payload) {
      const rqId = Number(payload.getAttribute("data-rq-id"));
      let rows = [];
      let meta = {};
      try {
        rows = JSON.parse(decodeURIComponent(payload.getAttribute("data-rows") || "%5B%5D"));
      } catch (_) {
        rows = [];
      }
      try {
        meta = JSON.parse(decodeURIComponent(payload.getAttribute("data-meta") || "%7B%7D"));
      } catch (_) {
        meta = {};
      }
      return { rqId, rows, meta };
    }

    // Legacy fallback: #rq-meta + #chart-data
    const metaEl = $("#rq-meta");
    const dataEl = $("#chart-data");
    if (metaEl && dataEl) {
      const rqId = Number(metaEl.getAttribute("data-rq-id"));
      let rows = [];
      try {
        rows = JSON.parse(dataEl.textContent || "[]");
      } catch (_) {
        rows = [];
      }
      return { rqId, rows, meta: {} };
    }

    return null;
  }

  function renderChart(rqId, rows, meta) {
    if (!ensureChartJs()) return;

    const canvas = $("#rqChart");
    if (!canvas) return showMsg("Chart canvas not found.");

    if (!rows || rows.length === 0) {
      return showMsg("Not enough data to visualize.");
    }

    // Clear any previous chart (hot reload / SPA-ish navigation)
    if (canvas.__chartInstance) {
      try {
        canvas.__chartInstance.destroy();
      } catch (_) {}
      canvas.__chartInstance = null;
    }

    const p = buildPalette();
    const ctx = canvas.getContext("2d");

    // Default sizing: increase height if lots of labels (esp. horizontal bars)
    const defaultHeight = 420;
    const suggested = Math.min(900, Math.max(defaultHeight, 40 + rows.length * 22));
    canvas.height = suggested;

    // Helpers for common fields
    const festYearLabel = (r) => `${r.festival_name ?? "Festival"} (${r.year_event ?? "?"})`;
    const editionLabel = (r) => `${r.festival_name ?? "Festival"} '${String(r.year_event ?? "").slice(-2)}`;

    let config = null;

    // RQ1: Horizontal bar — top editions by distinct films
    if (rqId === 1) {
      const data = topN(sortBy(rows, "distinct_films_programmed", "desc"), 12);
      config = {
        type: "bar",
        data: {
          labels: data.map(festYearLabel),
          datasets: [
            {
              label: "Distinct films programmed",
              data: data.map((r) => toNum(r.distinct_films_programmed) ?? 0),
              backgroundColor: p.primary,
              borderColor: p.primary,
              borderWidth: 1,
            },
          ],
        },
        options: {
          indexAxis: "y",
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { labels: { color: "#fff" } } },
          scales: {
            x: { grid: { color: p.border }, ticks: { color: p.muted }, beginAtZero: true },
            y: { grid: { display: false }, ticks: { color: p.muted } },
          },
        },
      };
    }

    // RQ2: Vertical bar — films vs distinct festivals
    else if (rqId === 2) {
      const data = topN(sortBy(rows, "distinct_festivals", "desc"), 15);
      config = {
        type: "bar",
        data: {
          labels: data.map((r) => truncate(r.title_va, 22)),
          datasets: [
            { label: "Distinct festivals", data: data.map((r) => toNum(r.distinct_festivals) ?? 0), backgroundColor: p.secondary },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { labels: { color: "#fff" } } },
          scales: {
            y: { beginAtZero: true, grid: { color: p.border }, ticks: { color: p.muted } },
            x: { grid: { display: false }, ticks: { color: p.muted } },
          },
        },
      };
    }

    // RQ3: Scatter — programme size (x) vs country diversity (y)
    else if (rqId === 3) {
      const data = topN(sortBy(rows, "distinct_production_countries", "desc"), 25);
      config = {
        type: "scatter",
        data: {
          datasets: [
            {
              label: "Editions (size vs country diversity)",
              data: data.map((r) => ({ x: toNum(r.programme_films) ?? 0, y: toNum(r.distinct_production_countries) ?? 0 })),
              backgroundColor: p.primary,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { labels: { color: "#fff" } } },
          scales: {
            x: { title: { display: true, text: "Programme films", color: p.muted }, grid: { color: p.border }, ticks: { color: p.muted } },
            y: { title: { display: true, text: "Distinct production countries", color: p.muted }, grid: { color: p.border }, ticks: { color: p.muted }, beginAtZero: true },
          },
        },
      };
    }

    // RQ4: Stacked bar — coproduction vs non-coproduction (top editions)
    else if (rqId === 4) {
      const data = topN(sortBy(rows, "coproduction_films", "desc"), 10);
      const totals = data.map((r) => toNum(r.programme_films) ?? 0);
      const copro = data.map((r) => toNum(r.coproduction_films) ?? 0);
      const non = copro.map((c, i) => Math.max(0, (totals[i] ?? 0) - (c ?? 0)));

      config = {
        type: "bar",
        data: {
          labels: data.map(editionLabel),
          datasets: [
            { label: "Coproduction films", data: copro, backgroundColor: p.primary, stack: "s1" },
            { label: "Other films", data: non, backgroundColor: p.soft, stack: "s1" },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { labels: { color: "#fff" } } },
          scales: {
            y: { beginAtZero: true, grid: { color: p.border }, ticks: { color: p.muted } },
            x: { grid: { display: false }, ticks: { color: p.muted } },
          },
        },
      };
    }

    // RQ5: PolarArea — multilingual share (%) by edition (top editions)
    else if (rqId === 5) {
      const data = topN(sortBy(rows, "multilingual_films", "desc"), 10);
      const pct = data.map((r) => {
        const total = toNum(r.programme_films) ?? 0;
        const multi = toNum(r.multilingual_films) ?? 0;
        return total > 0 ? Math.round((multi / total) * 1000) / 10 : 0;
      });

      config = {
        type: "polarArea",
        data: {
          labels: data.map(editionLabel),
          datasets: [
            {
              label: "Multilingual films (%)",
              data: pct,
              backgroundColor: [
                p.primary,
                p.secondary,
                "rgba(255,200,0,0.65)",
                "rgba(150,0,255,0.65)",
                "rgba(0,200,120,0.65)",
                "rgba(255,120,0,0.65)",
                "rgba(120,120,255,0.65)",
                "rgba(255,0,150,0.65)",
                "rgba(0,150,255,0.65)",
                "rgba(200,255,0,0.65)",
              ],
              borderColor: p.border,
              borderWidth: 1,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { labels: { color: "#fff" } } },
          scales: { r: { ticks: { color: p.muted }, grid: { color: p.border } } },
        },
      };
    }

    // ✅ RQ6: Horizontal bar — top overlaps for the selected year (no year trend)
    else if (rqId === 6) {
      const data = topN(sortBy(rows, "shared_films", "desc"), 15);
      const yearTag = meta && meta.year ? ` (${meta.year})` : "";
      config = {
        type: "bar",
        data: {
          labels: data.map((r) => truncate(`${r.festival_a} × ${r.festival_b}`, 42)),
          datasets: [
            {
              label: `Shared films${yearTag}`,
              data: data.map((r) => toNum(r.shared_films) ?? 0),
              backgroundColor: p.secondary,
            },
          ],
        },
        options: {
          indexAxis: "y",
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { labels: { color: "#fff" } } },
          scales: {
            x: { beginAtZero: true, grid: { color: p.border }, ticks: { color: p.muted } },
            y: { grid: { display: false }, ticks: { color: p.muted } },
          },
        },
      };
    }

    // RQ7: Horizontal bar — avg programme age gap by festival
    else if (rqId === 7) {
      const data = topN(sortBy(rows, "avg_programme_age_gap_years", "desc"), 15);
      config = {
        type: "bar",
        data: {
          labels: data.map((r) => truncate(r.festival_name, 26)),
          datasets: [{ label: "Avg age gap (years)", data: data.map((r) => toNum(r.avg_programme_age_gap_years) ?? 0), backgroundColor: "rgba(150,0,255,0.65)" }],
        },
        options: {
          indexAxis: "y",
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { labels: { color: "#fff" } } },
          scales: {
            x: { beginAtZero: true, grid: { color: p.border }, ticks: { color: p.muted } },
            y: { grid: { display: false }, ticks: { color: p.muted } },
          },
        },
      };
    }

    // RQ8: Horizontal bar — longest consecutive run length (years)
else if (rqId === 8) {
  const data = topN(sortBy(rows, "longest_consecutive_years", "desc"), 15);

  config = {
    type: "bar",
    data: {
      labels: data.map((r) => truncate(r.festival_name, 26)),
      datasets: [
        {
          label: "Longest consecutive run (years)",
          data: data.map((r) => toNum(r.longest_consecutive_years) ?? 0),
          backgroundColor: "rgba(255,200,0,0.65)",
          borderColor: "rgba(255,200,0,0.9)",
          borderWidth: 1,
        },
      ],
    },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: "#fff" } },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const r = data[ctx.dataIndex] || {};
              const start = r.start_year ?? "?";
              const end = r.end_year ?? "?";
              const years = ctx.parsed.x ?? 0;
              return `${years} years (${start}–${end})`;
            },
          },
        },
      },
      scales: {
        x: {
          beginAtZero: true,
          grid: { color: p.border },
          ticks: { color: p.muted },
        },
        y: {
          grid: { display: false },
          ticks: { color: p.muted },
        },
      },
    },
  };
}

    // RQ9: Bubble — completeness rate vs programme size, bubble size = complete_films
    else if (rqId === 9) {
      const data = topN(sortBy(rows, "completeness_rate", "desc"), 25);
      config = {
        type: "bubble",
        data: {
          datasets: [
            {
              label: "Editions (size vs completeness)",
              data: data.map((r) => {
                const prog = toNum(r.programme_films) ?? 0;
                const rate = (toNum(r.completeness_rate) ?? 0) * 100;
                const complete = toNum(r.complete_films) ?? 0;
                const radius = Math.max(4, Math.min(18, Math.sqrt(complete) / 2));
                return { x: prog, y: rate, r: radius };
              }),
              backgroundColor: "rgba(0,150,255,0.55)",
              borderColor: "rgba(0,150,255,0.9)",
              borderWidth: 1,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { labels: { color: "#fff" } } },
          scales: {
            x: { title: { display: true, text: "Programme films", color: p.muted }, grid: { color: p.border }, ticks: { color: p.muted } },
            y: { title: { display: true, text: "Completeness rate (%)", color: p.muted }, grid: { color: p.border }, ticks: { color: p.muted }, suggestedMin: 0, suggestedMax: 100 },
          },
        },
      };
    }

    // RQ10: Mixed — bars for top_genre_changes + line for years_cnt (2 axes)
    else if (rqId === 10) {
      const data = topN(sortBy(rows, "top_genre_changes", "desc"), 15);
      config = {
        type: "bar",
        data: {
          labels: data.map((r) => truncate(r.festival_name, 24)),
          datasets: [
            { type: "bar", label: "Top-genre changes", data: data.map((r) => toNum(r.top_genre_changes) ?? 0), backgroundColor: p.primary, yAxisID: "y" },
            { type: "line", label: "Years in dataset", data: data.map((r) => toNum(r.years_cnt) ?? 0), borderColor: p.secondary, backgroundColor: "rgba(0,240,255,0.15)", tension: 0.25, yAxisID: "y1" },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { labels: { color: "#fff" } } },
          scales: {
            y: { beginAtZero: true, grid: { color: p.border }, ticks: { color: p.muted }, position: "left" },
            y1: { beginAtZero: true, grid: { display: false }, ticks: { color: p.muted }, position: "right" },
            x: { grid: { display: false }, ticks: { color: p.muted } },
          },
        },
      };
    }

    // Fallback
    else {
      const keys = Object.keys(rows[0] || {});
      const numericKey = keys.find((k) => typeof rows[0][k] === "number" || Number.isFinite(Number(rows[0][k])));
      const labelKey = keys.find((k) => typeof rows[0][k] === "string") || keys[0];
      const data = topN(rows, 15);

      config = {
        type: "bar",
        data: {
          labels: data.map((r) => truncate(r[labelKey], 24)),
          datasets: [{ label: numericKey || "value", data: data.map((r) => toNum(r[numericKey]) ?? 0), backgroundColor: p.secondary }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { labels: { color: "#fff" } } },
          scales: {
            y: { beginAtZero: true, grid: { color: p.border }, ticks: { color: p.muted } },
            x: { grid: { display: false }, ticks: { color: p.muted } },
          },
        },
      };
    }

    try {
      const chart = new Chart(ctx, config);
      canvas.__chartInstance = chart;
    } catch (e) {
      console.error("[RQ CHART ERROR]", e);
      showMsg("Chart failed to render (see console for details).");
    }
  }

  function init() {
    const payload = readPayload();
    if (!payload) return;
    renderChart(payload.rqId, payload.rows, payload.meta);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
