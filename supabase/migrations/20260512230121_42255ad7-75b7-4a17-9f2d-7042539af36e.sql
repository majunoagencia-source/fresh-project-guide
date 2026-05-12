-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Schedule the recovery job
-- Note: We use the net.http_post (which is the schema for pg_net)
SELECT cron.schedule(
    'webhook-recovery-job',
    '*/5 * * * *',
    $$
    SELECT
      net.http_post(
        url := (SELECT current_setting('request.headers')::jsonb->>'x-forwarded-proto' || '://' || current_setting('request.headers')::jsonb->>'host') || '/functions/v1/webhook-recovery',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'SUPABASE_SERVICE_ROLE_KEY' LIMIT 1)
        ),
        body := '{}'
      ) as request_id;
    $$
);
