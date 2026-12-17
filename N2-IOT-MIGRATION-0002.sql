-- N2 IOT migration 0002: direct Cloudflare Worker <-> ESP32 control
-- Run AFTER the existing N2 IOT base schema. Existing auth/houses/devices/device_state are retained.

ALTER TABLE device_state ADD COLUMN relay_0 INTEGER NOT NULL DEFAULT 0 CHECK (relay_0 IN (0,1));
ALTER TABLE device_state ADD COLUMN relay_1 INTEGER NOT NULL DEFAULT 0 CHECK (relay_1 IN (0,1));
ALTER TABLE device_state ADD COLUMN relay_2 INTEGER NOT NULL DEFAULT 0 CHECK (relay_2 IN (0,1));
ALTER TABLE device_state ADD COLUMN relay_3 INTEGER NOT NULL DEFAULT 0 CHECK (relay_3 IN (0,1));
ALTER TABLE device_state ADD COLUMN tank_level REAL;
ALTER TABLE device_state ADD COLUMN tank_percent REAL;
ALTER TABLE device_state ADD COLUMN wifi_rssi INTEGER;
ALTER TABLE device_state ADD COLUMN state_updated_at INTEGER;

CREATE TABLE IF NOT EXISTS device_commands (
  id TEXT PRIMARY KEY,
  device_id TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  created_by TEXT NOT NULL REFERENCES users(id),
  command_type TEXT NOT NULL CHECK (command_type IN ('relay_set','all_off')),
  channel INTEGER,
  value INTEGER,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','delivered','executed','failed','expired')),
  created_at INTEGER NOT NULL,
  delivered_at INTEGER,
  completed_at INTEGER,
  error_code TEXT,
  CHECK ((command_type='relay_set' AND channel BETWEEN 0 AND 3 AND value IN (0,1)) OR command_type='all_off')
);
CREATE INDEX IF NOT EXISTS idx_device_commands_queue ON device_commands(device_id,status,created_at);
CREATE INDEX IF NOT EXISTS idx_device_commands_owner ON device_commands(created_by,created_at);
