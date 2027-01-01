CREATE TABLE sandbox_checkouts (
  company TEXT PRIMARY KEY,
  generation TEXT NOT NULL,
  cycle TEXT NOT NULL,
  attempt TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
