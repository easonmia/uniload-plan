import type { PublishedManifest } from "../src/domain/driverManifest";

export interface D1Result<T = Record<string, unknown>> { results: T[]; meta: { changes: number } }
export interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<D1Result<T>>;
  run(): Promise<D1Result>;
}
export interface D1Database { prepare(sql: string): D1Statement }
type Snapshot = { revision: number; raw: string };

export function createD1TeamStore(db: D1Database) {
  return {
    async get(company: string): Promise<Snapshot | null> {
      return db.prepare("SELECT revision, raw FROM workspaces WHERE company = ?").bind(company).first<Snapshot>();
    },
    async save(company: string, revision: number, raw: string): Promise<number | null> {
      const statement = revision === 0
        ? db.prepare("INSERT INTO workspaces (company, revision, raw) VALUES (?, 1, ?) ON CONFLICT DO NOTHING").bind(company, raw)
        : db.prepare("UPDATE workspaces SET previous = raw, raw = ?, revision = revision + 1 WHERE company = ? AND revision = ?").bind(raw, company, revision);
      return (await statement.run()).meta.changes ? revision + 1 : null;
    },
    async restorePrevious(company: string, revision: number): Promise<Snapshot | null> {
      return db.prepare(`UPDATE workspaces SET raw = previous, previous = raw, revision = revision + 1
        WHERE company = ? AND revision = ? AND previous IS NOT NULL RETURNING raw, revision`)
        .bind(company, revision).first<Snapshot>();
    },
    async publish(company: string, revision: number, entry: PublishedManifest): Promise<boolean> {
      const result = await db.prepare(`INSERT INTO manifests (company, project, body, published_at)
        SELECT company, ?, ?, ? FROM workspaces WHERE company = ? AND revision = ?
        ON CONFLICT (company, project) DO UPDATE SET body = excluded.body, published_at = excluded.published_at`)
        .bind(entry.projectId, JSON.stringify(entry), entry.publishedAt, company, revision).run();
      return result.meta.changes > 0;
    },
    async manifests(company: string): Promise<PublishedManifest[]> {
      const result = await db.prepare("SELECT body FROM manifests WHERE company = ? ORDER BY published_at DESC, project")
        .bind(company).all<{ body: string }>();
      return result.results.map(row => JSON.parse(row.body) as PublishedManifest);
    },
    async retract(company: string, project: string, publishedAt: string): Promise<boolean> {
      const result = await db.prepare("DELETE FROM manifests WHERE company = ? AND project = ? AND published_at = ?")
        .bind(company, project, publishedAt).run();
      return result.meta.changes > 0;
    },
  };
}
