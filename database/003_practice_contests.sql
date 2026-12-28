CREATE TABLE contests (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  starts INTEGER NOT NULL,
  ends INTEGER NOT NULL CHECK(ends > starts),
  creator INTEGER NOT NULL
) STRICT;
CREATE TABLE contest_problems (
  contest INTEGER NOT NULL REFERENCES contests(id),
  problem INTEGER NOT NULL,
  version INTEGER NOT NULL,
  title TEXT NOT NULL,
  PRIMARY KEY(contest, problem)
) STRICT;
CREATE TABLE contest_entries (
  contest INTEGER NOT NULL REFERENCES contests(id),
  user INTEGER NOT NULL,
  alias TEXT NOT NULL,
  joined INTEGER NOT NULL,
  PRIMARY KEY(contest, user),
  UNIQUE(contest, alias)
) STRICT;
CREATE TABLE contest_attempts (
  contest INTEGER NOT NULL,
  user INTEGER NOT NULL,
  problem INTEGER NOT NULL,
  job INTEGER PRIMARY KEY,
  submitted INTEGER NOT NULL,
  FOREIGN KEY(contest, user) REFERENCES contest_entries(contest, user),
  FOREIGN KEY(contest, problem) REFERENCES contest_problems(contest, problem)
) STRICT;
CREATE INDEX idx_contest_entries_user ON contest_entries(user, contest);
CREATE INDEX idx_contest_attempts_entry ON contest_attempts(contest, user, problem);
PRAGMA user_version=3;
