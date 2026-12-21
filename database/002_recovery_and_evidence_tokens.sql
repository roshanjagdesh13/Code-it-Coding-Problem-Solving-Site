CREATE TABLE IF NOT EXISTS recovery_tokens(hash TEXT PRIMARY KEY, user INTEGER NOT NULL, expires INTEGER NOT NULL, used INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS evidence_tokens(hash TEXT PRIMARY KEY, ticket INTEGER NOT NULL, reviewer INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_records_kind ON records(kind);
CREATE INDEX IF NOT EXISTS idx_audit_accessed ON audit(accessed);
PRAGMA user_version=2;
