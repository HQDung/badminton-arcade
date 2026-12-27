CREATE TABLE IF NOT EXISTS park_links (
  source TEXT NOT NULL,
  target TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'friends', 'blocked')),
  PRIMARY KEY (source, target)
);
CREATE INDEX IF NOT EXISTS park_links_target ON park_links (target);
CREATE TABLE IF NOT EXISTS park_reports (
  source TEXT NOT NULL,
  target TEXT NOT NULL,
  created INTEGER NOT NULL,
  PRIMARY KEY (source, target)
);
