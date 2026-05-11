-- Schedule the maintenance task to run every day at 03:00 UTC
SELECT cron.schedule(
  'daily-system-maintenance',
  '0 3 * * *',
  $$
  SELECT
    net.http_post(
      url:=(SELECT value FROM private.settings WHERE key = 'supabase_url') || '/functions/v1/daily-maintenance',
      headers:=jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (SELECT value FROM private.settings WHERE key = 'service_role_key')
      ),
      body:=jsonb_build_object('triggered_by', 'cron')
    ) as request_id;
  $$
);

-- Ensure private.settings has the needed values (usually configured via env, but for cron we need them in DB)
CREATE SCHEMA IF NOT EXISTS private;
CREATE TABLE IF NOT EXISTS private.settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

-- Note: These values must be populated manually or via an initial setup script
-- INSERT INTO private.settings (key, value) VALUES ('supabase_url', '...'), ('service_role_key', '...') ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
