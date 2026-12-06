import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { DatabaseSync, backup } from "node:sqlite";

const [source, destination] = process.argv.slice(2).map(path => resolve(path));
if (!source || !destination || !existsSync(source) || existsSync(destination))
  throw new Error("Provide an existing team database and a new backup filename.");
process.umask(0o077);
const db = new DatabaseSync(source, { readOnly: true });
try {
  await backup(db, destination);
  console.log("Team database backup written.");
} finally {
  db.close();
}
