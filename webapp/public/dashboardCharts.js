/* public/dashboardCharts.js
   Dashboard charts renderer (Chart.js)
   - No inline JS (CSP-safe)
*/

(function () {
  function $(sel) {
    return document.querySelector(sel);
  }

  function getCssVar(name, fallback) {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }

  function toNum(x) {
    const n = Number(x);
    return Number.isFinite(n) ? n : 0;
  }

  function showMsg(canvasId, msg) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const wrap = canvas.closest(".chart-container");
    if (!wrap) return;
    wrap.innerHTML = `<p class="muted" style="text-align:center; padding-top:120px;">${msg}</p>`;
  }

  function ensureChartJs() {
    return !!window.Chart;
  }

  function destroyIfAny(canvas) {
    if (canvas && canvas.__chartInstance) {
      try {
        canvas.__chartInstance.destroy();
      } catch (_) {}
      canvas.__chartInstance = null;
    }
  }

  function renderLine(canvasId, labels, values, label) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    destroyIfAny(canvas);

    const primary = getCssVar("--primary", "#FF0055");
    const border = getCssVar("--border", "#2d2f3d");
    const muted = getCssVar("--text-muted", "#8b8d9b");

    const ctx = canvas.getContext("2d");
    const chart = new Chart(ctx, {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label,
            data: values,
            borderColor: primary,
            backgroundColor: "rgba(255,0,85,0.15)",
            tension: 0.25,
            fill: true,
            pointRadius: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: "#fff" } },
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: border },
            ticks: { color: muted },
          },
          x: {
            grid: { display: false },
            ticks: { color: muted },
          },
        },
      },
    });

    canvas.__chartInstance = chart;
  }

  function renderBar(canvasId, labels, values, label) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    destroyIfAny(canvas);

    const secondary = getCssVar("--secondary", "#00F0FF");
    const border = getCssVar("--border", "#2d2f3d");
    const muted = getCssVar("--text-muted", "#8b8d9b");

    const ctx = canvas.getContext("2d");
    const chart = new Chart(ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label,
            data: values,
            backgroundColor: secondary,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: "#fff" } },
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: border },
            ticks: { color: muted },
          },
          x: {
            grid: { display: false },
            ticks: { color: muted },
          },
        },
      },
    });

    canvas.__chartInstance = chart;
  }

  function init() {
    if (!ensureChartJs()) {
      showMsg("filmsByYearChart", "Chart.js failed to load.");
      showMsg("editionsByYearChart", "Chart.js failed to load.");
      return;
    }

    const dataEl = $("#dashboard-data");
    if (!dataEl) return;

    let data = {};
    try {
      data = JSON.parse(dataEl.textContent || "{}");
    } catch (e) {
      console.error("[Dashboard] Bad JSON", e);
      showMsg("filmsByYearChart", "Dashboard data failed to load.");
      showMsg("editionsByYearChart", "Dashboard data failed to load.");
      return;
    }

    const films = Array.isArray(data.filmsByYear) ? data.filmsByYear : [];
    const editions = Array.isArray(data.editionsByYear) ? data.editionsByYear : [];

    if (!films.length) {
      showMsg("filmsByYearChart", "No film-year data to visualize.");
    } else {
      const labels = films.map((r) => String(r.year));
      const values = films.map((r) => toNum(r.n));
      renderLine("filmsByYearChart", labels, values, "Films produced");
    }

    if (!editions.length) {
      showMsg("editionsByYearChart", "No edition-year data to visualize.");
    } else {
      const labels = editions.map((r) => String(r.year));
      const values = editions.map((r) => toNum(r.n));
      renderBar("editionsByYearChart", labels, values, "Festival editions");
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
