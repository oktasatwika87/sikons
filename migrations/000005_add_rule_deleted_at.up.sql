-- Sebelumnya is_active = false berarti dua hal: aturan dijeda, atau aturan
-- dihapus. Akibatnya aturan yang dijeda ikut hilang dari daftar dan tidak bisa
-- dilanjutkan. Sekarang yang dihapus punya tandanya sendiri.
ALTER TABLE availability_rules ADD COLUMN deleted_at timestamptz;

-- Yang sudah nonaktif sebelum migrasi ini semuanya memang tidak terlihat lagi
-- oleh dosen, jadi dianggap terhapus.
UPDATE availability_rules SET deleted_at = updated_at WHERE NOT is_active;

-- Aturan yang sudah dihapus tidak boleh hidup lagi.
ALTER TABLE availability_rules ADD CONSTRAINT rule_deleted_inactive
    CHECK (deleted_at IS NULL OR NOT is_active);
