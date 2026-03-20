ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS subscription_override boolean NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS subscription_source text NOT NULL DEFAULT 'system',
ADD COLUMN IF NOT EXISTS provider_plan_type text,
ADD COLUMN IF NOT EXISTS provider_plan_expires_at timestamp with time zone,
ADD COLUMN IF NOT EXISTS provider_subscription_status text,
ADD COLUMN IF NOT EXISTS provider_synced_at timestamp with time zone;