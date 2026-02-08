const path = require("path");
const express = require("express");

const filmsRouter = require("./routes/films");
const editionsRouter = require("./routes/editions");
const rqsRouter = require("./routes/rqs");

const app = express();

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, "public")));

function getBasePrefix(req) {
  const port = process.env.PORT || "3000";

  // (1) from current request path
  const u1 = req.originalUrl.split("?")[0];
  const m1 = u1.match(/^(\/proxy\/\d+)\//);
  if (m1) return m1[1] + "/";

  // (2) from referer
  const ref = req.headers.referer;
  if (ref && typeof ref === "string") {
    try {
      const ru = new URL(ref);
      const m2 = ru.pathname.match(/^(\/proxy\/\d+)\//);
      if (m2) return m2[1] + "/";
    } catch (_) {}
  }

  // (3) fallback
  return `/`;
}

app.use((req, res, next) => {
  const base = getBasePrefix(req);

  // url("") -> "/proxy/3000/"
  // url("films") -> "/proxy/3000/films"
  res.locals.url = (p = "") => {
    const clean = String(p).replace(/^\/+/, "");
    return base + clean;
  };

  next();
});

app.get("/", (req, res) => {
  res.render("home", { title: "Festival DB Explorer" });
});

app.use("/films", filmsRouter);
app.use("/editions", editionsRouter);
app.use("/rqs", rqsRouter);

app.use((req, res) => {
  res.status(404).send("Not Found");
});

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Web app running on port ${port}`);
});
