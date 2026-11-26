import mysql from "mysql2/promise";
import dotenv from "dotenv";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({
  path: path.join(__dirname, ".env.local")
});

// Load the Aiven CA certificate.
// Production uses an environment variable.
// Local development uses ca.pem.
const caPath = path.join(__dirname, "ca.pem");

let caCertificate;

if (process.env.DB_SSL_CA_BASE64) {
  caCertificate = Buffer.from(
    process.env.DB_SSL_CA_BASE64,
    "base64"
  ).toString("utf8");
} else if (fs.existsSync(caPath)) {
  caCertificate = fs.readFileSync(caPath, "utf8");
} else {
  throw new Error("Database SSL certificate is missing.");
}

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,

  ssl: {
    ca: caCertificate,
    rejectUnauthorized: true
  },

  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

export default pool;