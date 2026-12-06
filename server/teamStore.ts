import { backup, DatabaseSync } from "node:sqlite";
import type { PublishedManifest } from "../src/domain/driverManifest";

type Snapshot = { revision: number; raw: string };
type StoredWorkspace = Snapshot & { previous: string | null };

export function createTeamStore(path: string) {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS workspaces (
      company TEXT PRIMARY KEY, revision INTEGER NOT NULL, raw TEXT NOT NULL, previous TEXT
    );
    CREATE TABLE IF NOT EXISTS manifests (
      company TEXT NOT NULL, project TEXT NOT NULL, body TEXT NOT NULL, published_at TEXT NOT NULL,
      PRIMARY KEY (company, project)
    );
  `);
  const read = db.prepare("SELECT revision, raw, previous FROM workspaces WHERE company = ?");
  const get = (company: string) => read.get(company) as StoredWorkspace | undefined;
  const insert = db.prepare("INSERT INTO workspaces (company, revision, raw) VALUES (?, 1, ?) ON CONFLICT DO NOTHING");
  const update = db.prepare("UPDATE workspaces SET previous = raw, raw = ?, revision = revision + 1 WHERE company = ? AND revision = ?");
  const rollback = db.prepare(`UPDATE workspaces
    SET raw = previous, previous = raw, revision = revision + 1
    WHERE company = ? AND revision = ? AND previous IS NOT NULL
    RETURNING raw, revision`);
  const publish = db.prepare(`
    INSERT INTO manifests (company, project, body, published_at)
    SELECT company, ?, ?, ? FROM workspaces WHERE company = ? AND revision = ?
    ON CONFLICT (company, project) DO UPDATE SET body = excluded.body, published_at = excluded.published_at
  `);
  const published = db.prepare("SELECT body FROM manifests WHERE company = ? ORDER BY published_at DESC, project");
  const retract = db.prepare("DELETE FROM manifests WHERE company = ? AND project = ? AND published_at = ?");

  return {
    get(company: string): Snapshot | null {
      const row = get(company);
      return row ? { raw: row.raw, revision: row.revision } : null;
    },
    save(company: string, revision: number, raw: string): number | null {
      const result = revision === 0 ? insert.run(company, raw) : update.run(raw, company, revision);
      return result.changes ? revision + 1 : null;
    },
    restorePrevious(company: string, revision: number): Snapshot | null {
      return (rollback.get(company, revision) as Snapshot | undefined) ?? null;
    },
    publish(company: string, revision: number, entry: PublishedManifest): boolean {
      return Boolean(publish.run(entry.projectId, JSON.stringify(entry), entry.publishedAt, company, revision).changes);
    },
    manifests(company: string): PublishedManifest[] {
      return published.all(company).map(row => JSON.parse(row.body as string) as PublishedManifest);
    },
    retract(company: string, project: string, publishedAt: string): boolean {
      return Boolean(retract.run(company, project, publishedAt).changes);
    },
    backup(destination: string) { return backup(db, destination); },
    close() { db.close(); },
  };
}
