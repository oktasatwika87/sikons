-- Rollback migrasi 000005
ALTER TABLE availability_rules DROP CONSTRAINT IF EXISTS rule_deleted_inactive;
ALTER TABLE availability_rules DROP COLUMN IF EXISTS deleted_at;
