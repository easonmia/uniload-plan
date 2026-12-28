CREATE TABLE sandbox_subscriptions (
  id TEXT PRIMARY KEY,
  company TEXT NOT NULL,
  status TEXT NOT NULL,
  access_until INTEGER NOT NULL,
  cancel_pending INTEGER NOT NULL,
  event_created INTEGER NOT NULL
);
CREATE INDEX sandbox_subscriptions_company ON sandbox_subscriptions(company);
