
CREATE OR REPLACE FUNCTION public.restrict_profile_self_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
BEGIN
  -- Allow service_role (edge functions) — auth.uid() is null when using service_role key
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  -- If the update is from an admin, allow everything
  IF public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;

  -- For regular users, preserve sensitive fields from OLD row
  NEW.plan_type := OLD.plan_type;
  NEW.plan_expires_at := OLD.plan_expires_at;
  NEW.plan_started_at := OLD.plan_started_at;
  NEW.status := OLD.status;
  NEW.active := OLD.active;
  NEW.subscription_override := OLD.subscription_override;
  NEW.subscription_source := OLD.subscription_source;
  NEW.provider_plan_type := OLD.provider_plan_type;
  NEW.provider_plan_expires_at := OLD.provider_plan_expires_at;
  NEW.provider_subscription_status := OLD.provider_subscription_status;
  NEW.provider_synced_at := OLD.provider_synced_at;
  NEW.email := OLD.email;
  NEW.created_at := OLD.created_at;

  RETURN NEW;
END;
$$;
