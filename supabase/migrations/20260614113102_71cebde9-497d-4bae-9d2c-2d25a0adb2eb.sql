-- 1. Harden view: run as invoker so RLS applies
ALTER VIEW public.webhook_operations_summary SET (security_invoker = on);

-- 2. Alert function for security_failed webhooks (HMAC failures)
CREATE OR REPLACE FUNCTION public.check_security_failed_webhooks(_threshold integer DEFAULT 5)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  fail_count integer;
  today_key text;
  already_alerted boolean;
BEGIN
  today_key := to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD');

  SELECT COUNT(*) INTO fail_count
  FROM public.processed_webhooks
  WHERE status = 'security_failed'
    AND created_at > now() - interval '24 hours';

  IF fail_count < _threshold THEN
    RETURN jsonb_build_object('alerted', false, 'count', fail_count, 'threshold', _threshold);
  END IF;

  -- De-dupe: only one alert per UTC day
  SELECT EXISTS (
    SELECT 1 FROM public.system_alerts
    WHERE type = 'security_failed_spike'
      AND metadata->>'day' = today_key
  ) INTO already_alerted;

  IF already_alerted THEN
    RETURN jsonb_build_object('alerted', false, 'reason', 'already_alerted_today', 'count', fail_count);
  END IF;

  INSERT INTO public.system_alerts (type, severity, message, metadata)
  VALUES (
    'security_failed_spike',
    'critical',
    format('Webhooks com falha de HMAC nas últimas 24h: %s (limite: %s). NÃO reprocessar automaticamente — validar origem.', fail_count, _threshold),
    jsonb_build_object('day', today_key, 'count', fail_count, 'threshold', _threshold, 'window', '24h')
  );

  RETURN jsonb_build_object('alerted', true, 'count', fail_count, 'threshold', _threshold);
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_security_failed_webhooks(integer) TO service_role;