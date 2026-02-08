// Load environment variables from .env into process.env
require("dotenv").config({ override: true });

const mysql = require("mysql2/promise");

// Read DB connection settings from environment with sensible defaults
const dbHost = process.env.DB_HOST || "localhost";
const dbPort = Number(process.env.DB_PORT || 3306);

// Create a MySQL connection pool (recommended for web apps)
const pool = mysql.createPool({
  host: dbHost,
  port: dbPort,
  user: process.env.DB_USER,         // e.g. "root" or a dedicated app user
  password: process.env.DB_PASSWORD, // password for DB_USER
  database: process.env.DB_NAME,     // target schema/database name
  connectionLimit: 10,               // max concurrent connections in the pool
  waitForConnections: true,          // queue requests when pool is busy instead of failing
});

// Debug line so you KNOW what connection settings are being used
// NOTE: This prints user + database + host/port, but not the password.
console.log(
  `[DB] host=${dbHost} port=${dbPort} user=${process.env.DB_USER} db=${process.env.DB_NAME}`
);

// Small helper to run parameterized SQL queries
// Returns only the "rows" portion from mysql2's execute() result
async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

module.exports = { pool, query };
