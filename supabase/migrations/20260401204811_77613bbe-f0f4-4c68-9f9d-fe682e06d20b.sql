
-- Drop the permissive self-update policy that allows users to change sensitive fields
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;

-- Create a restricted self-update policy using a validation trigger
-- Users can only update: name, avatar_url, phone
CREATE OR REPLACE FUNCTION public.restrict_profile_self_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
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

-- Attach the trigger
DROP TRIGGER IF EXISTS trg_restrict_profile_self_update ON public.profiles;
CREATE TRIGGER trg_restrict_profile_self_update
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.restrict_profile_self_update();

-- Re-create the user self-update policy (RLS still gates row access)
CREATE POLICY "Users can update own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id);
