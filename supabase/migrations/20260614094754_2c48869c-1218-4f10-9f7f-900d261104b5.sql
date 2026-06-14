
-- 1. Audit log table
CREATE TABLE IF NOT EXISTS public.profile_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL,
  changed_at timestamptz NOT NULL DEFAULT now(),
  changed_by uuid,
  source text,
  old_values jsonb,
  new_values jsonb,
  changed_fields text[]
);

CREATE INDEX IF NOT EXISTS idx_profile_audit_log_profile ON public.profile_audit_log(profile_id, changed_at DESC);

GRANT SELECT ON public.profile_audit_log TO authenticated;
GRANT ALL ON public.profile_audit_log TO service_role;

ALTER TABLE public.profile_audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view all audit logs"
ON public.profile_audit_log FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- 2. Audit trigger function
CREATE OR REPLACE FUNCTION public.log_profile_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  changed text[];
  src text;
BEGIN
  changed := ARRAY[]::text[];
  IF NEW.status IS DISTINCT FROM OLD.status THEN changed := array_append(changed, 'status'); END IF;
  IF NEW.active IS DISTINCT FROM OLD.active THEN changed := array_append(changed, 'active'); END IF;
  IF NEW.plan_type IS DISTINCT FROM OLD.plan_type THEN changed := array_append(changed, 'plan_type'); END IF;
  IF NEW.plan_expires_at IS DISTINCT FROM OLD.plan_expires_at THEN changed := array_append(changed, 'plan_expires_at'); END IF;
  IF NEW.subscription_override IS DISTINCT FROM OLD.subscription_override THEN changed := array_append(changed, 'subscription_override'); END IF;
  IF NEW.subscription_source IS DISTINCT FROM OLD.subscription_source THEN changed := array_append(changed, 'subscription_source'); END IF;
  IF NEW.provider_subscription_status IS DISTINCT FROM OLD.provider_subscription_status THEN changed := array_append(changed, 'provider_subscription_status'); END IF;

  IF array_length(changed, 1) IS NULL THEN
    RETURN NEW;
  END IF;

  src := COALESCE(
    current_setting('app.audit_source', true),
    CASE WHEN auth.uid() IS NULL THEN 'service_role' ELSE 'authenticated:'||auth.uid()::text END
  );

  INSERT INTO public.profile_audit_log (profile_id, changed_by, source, old_values, new_values, changed_fields)
  VALUES (
    NEW.id,
    auth.uid(),
    src,
    jsonb_build_object(
      'status', OLD.status, 'active', OLD.active, 'plan_type', OLD.plan_type,
      'plan_expires_at', OLD.plan_expires_at, 'subscription_override', OLD.subscription_override,
      'subscription_source', OLD.subscription_source, 'provider_subscription_status', OLD.provider_subscription_status
    ),
    jsonb_build_object(
      'status', NEW.status, 'active', NEW.active, 'plan_type', NEW.plan_type,
      'plan_expires_at', NEW.plan_expires_at, 'subscription_override', NEW.subscription_override,
      'subscription_source', NEW.subscription_source, 'provider_subscription_status', NEW.provider_subscription_status
    ),
    changed
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_log_profile_changes ON public.profiles;
CREATE TRIGGER trg_log_profile_changes
AFTER UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.log_profile_changes();

-- 3. Fix the cleanup cron to RESPECT manual override (root cause of re-blocks)
CREATE OR REPLACE FUNCTION public.run_expired_users_cleanup()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM set_config('app.audit_source', 'cron:run_expired_users_cleanup', true);

  UPDATE public.profiles
  SET 
    status = 'bloqueado',
    active = false,
    updated_at = now()
  WHERE 
    plan_type IN ('mensal', 'semestral', 'anual')
    AND plan_expires_at < now()
    AND (status = 'aprovado' OR active = true)
    AND COALESCE(subscription_override, false) = false   -- NEW: never re-block manual overrides
    AND NOT public.has_role(id, 'admin');
END;
$$;
