import mysql from "mysql2/promise";
import { readFile } from "node:fs/promises";
const raw = process.env.DATABASE_URL;
if (!raw) throw new Error("DATABASE_URL fehlt");
const uri = raw.replace(/[?&]ssl=.*$/, "");
const host = new URL(uri).hostname;
const c = await mysql.createConnection({
  uri,
  ssl: ["127.0.0.1", "localhost", "::1"].includes(host)
    ? undefined
    : { rejectUnauthorized: true },
});
try {
  const sql = await readFile(
    new URL(
      "../drizzle/migrations/0009_praxis_wachstumsplan.sql",
      import.meta.url
    ),
    "utf8"
  );
  await c.query(sql);
  const [fields] = await c.query("SHOW COLUMNS FROM praxis_wachstumsplans");
  if (!fields.some(f => f.Field === "ai_attempted"))
    await c.query(
      "ALTER TABLE praxis_wachstumsplans ADD COLUMN ai_attempted TINYINT NOT NULL DEFAULT 0"
    );
  console.log(
    "Praxis-Wachstumsplan: additive Migration erfolgreich. Bestehende Leadtabellen unverändert."
  );
} finally {
  await c.end();
}
