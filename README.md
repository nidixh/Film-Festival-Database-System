# Fest Dash — Cinando Festival Programming Dashboard

A Node.js + Express + EJS web dashboard backed by a normalized MySQL database.  
It ingests the Cinando festival programming CSV files, builds a relational schema, and serves interactive views + research questions (RQ1–RQ10) with tables and charts.

---

## Tech Stack

- **Backend:** Node.js, Express
- **Frontend:** EJS templates, static JS/CSS, Chart.js
- **Database:** MySQL 8.x
- **Driver:** mysql2
- **Config:** dotenv

---

## Project Structure

```
Midterm/
  data/           # CSV files
  sql/            # schema + load + query scripts
  webapp/         # Node/Express app (package.json is here)
```

---

## Prerequisites

- **Node.js** (LTS recommended)
- **MySQL Server 8.x**
- Windows PowerShell (commands below assume PowerShell)

---

## 1) Database Setup (MySQL)

### 1.1 Create database + user
Open PowerShell and run:

```powershell
mysql -u root -p
```

Then execute:

```sql
CREATE DATABASE IF NOT EXISTS cinando_festivals;

CREATE USER IF NOT EXISTS 'cm3010_web'@'localhost' IDENTIFIED BY 'cm3010pass';
CREATE USER IF NOT EXISTS 'cm3010_web'@'127.0.0.1' IDENTIFIED BY 'cm3010pass';

GRANT ALL PRIVILEGES ON cinando_festivals.* TO 'cm3010_web'@'localhost';
GRANT ALL PRIVILEGES ON cinando_festivals.* TO 'cm3010_web'@'127.0.0.1';

FLUSH PRIVILEGES;
exit
```

---

## 2) Build Schema + Load CSV Data

> **Important:** This project uses `LOAD DATA LOCAL INFILE` to import CSVs.  
> You must enable **LOCAL INFILE** on both server and client.

### 2.1 Enable LOCAL INFILE (runtime method)
Run:

```powershell
mysql -u root -p -h 127.0.0.1 -e "SET GLOBAL local_infile = 1; SHOW VARIABLES LIKE 'local_infile';"
```

You should see `local_infile` = `ON`.

### 2.2 Run schema
From the repo root (`Midterm/`):

```powershell
Get-Content .\sql\01_schema.sql | mysql -u cm3010_web -p -h 127.0.0.1 cinando_festivals
```

### 2.3 Update CSV file paths in `02_load.sql`
Open:

```
sql/02_load.sql
```

Make sure:
- All imports use **`LOAD DATA LOCAL INFILE`** (NOT `LOAD DATA INFILE`)
- The CSV paths point to your local machine. Example Windows path format for MySQL strings:
  - `C:/Year 3 Sem 1/ADV DATABASES/Midterm/data/festivals_films.csv`
  - (use **forward slashes** `/`)

### 2.4 Load data
From repo root (`Midterm/`):

```powershell
Get-Content .\sql\02_load.sql | mysql --local-infile=1 -u cm3010_web -p -h 127.0.0.1 cinando_festivals
```

### 2.5 Verify data loaded (optional)
```powershell
mysql -u cm3010_web -p -h 127.0.0.1 cinando_festivals -e "SELECT COUNT(*) AS films FROM film; SELECT COUNT(*) AS festivals FROM festival; SELECT COUNT(*) AS editions FROM festivaledition;"
```

---

## 3) Configure the Web App

Go to the web app folder:

```powershell
cd .\webapp
```

Create a `.env` file inside `webapp/`:

```env
PORT=3000
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=cm3010_web
DB_PASSWORD=cm3010pass
DB_NAME=cinando_festivals
```

> ⚠️ Do **not** commit `.env` to GitHub. Use `.env.example` for sharing.

---

## 4) Run the App

From `Midterm/webapp/`:

```powershell
npm install
npm start
```

Open in your browser:

- http://localhost:3000/
- (or) http://127.0.0.1:3000/

---

## Troubleshooting

### “Loading local data is disabled…”
Enable it at runtime:

```powershell
mysql -u root -p -h 127.0.0.1 -e "SET GLOBAL local_infile = 1; SHOW VARIABLES LIKE 'local_infile';"
```

Then re-run the load step with:

```powershell
mysql --local-infile=1 ...
```

### “Access denied for user …”
- Confirm `.env` credentials match your MySQL user/password.
- Ensure both MySQL users exist:
  - `cm3010_web@localhost`
  - `cm3010_web@127.0.0.1`

### Links look wrong / pages route weirdly
If you previously had any environment-specific base-path logic, ensure local routes use normal paths like `/films`, `/rqs`, etc.

---

## Security Notes

- Add `.env` to `.gitignore`
- Do not upload database credentials or private dumps
- If you change the DB password, update `.env` accordingly
