CREATE TABLE arcade_profiles (
  id TEXT PRIMARY KEY,
  recovery_hash TEXT NOT NULL UNIQUE,
  writer TEXT NOT NULL,
  epoch INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE arcade_devices (
  hash TEXT PRIMARY KEY,
  profile TEXT NOT NULL REFERENCES arcade_profiles(id),
  created INTEGER NOT NULL
);

CREATE TABLE arcade_saves (
  profile TEXT NOT NULL REFERENCES arcade_profiles(id),
  game TEXT NOT NULL,
  revision INTEGER NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY (profile, game)
);

CREATE TABLE arcade_pairs (
  code TEXT PRIMARY KEY,
  profile TEXT NOT NULL REFERENCES arcade_profiles(id),
  source TEXT NOT NULL,
  expires INTEGER NOT NULL,
  target TEXT
);

CREATE TABLE arcade_attempts (
  bucket TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
