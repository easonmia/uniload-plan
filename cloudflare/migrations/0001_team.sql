CREATE TABLE IF NOT EXISTS workspaces (
  company TEXT PRIMARY KEY, revision INTEGER NOT NULL, raw TEXT NOT NULL, previous TEXT
);
CREATE TABLE IF NOT EXISTS manifests (
  company TEXT NOT NULL, project TEXT NOT NULL, body TEXT NOT NULL, published_at TEXT NOT NULL,
  PRIMARY KEY (company, project)
);
