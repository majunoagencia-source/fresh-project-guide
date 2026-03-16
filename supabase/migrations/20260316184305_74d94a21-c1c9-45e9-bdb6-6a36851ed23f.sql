
-- Coupons table
CREATE TABLE public.coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text NOT NULL UNIQUE,
  discount_type text NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value numeric NOT NULL CHECK (discount_value > 0),
  applicable_plans text[] NOT NULL DEFAULT '{mensal,semestral,anual}',
  expires_at timestamp with time zone,
  max_uses integer,
  max_uses_per_user integer,
  active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Coupon usage tracking
CREATE TABLE public.coupon_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id uuid NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_key text NOT NULL,
  original_amount numeric NOT NULL,
  discounted_amount numeric NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- RLS
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_usage ENABLE ROW LEVEL SECURITY;

-- Admin can manage coupons
CREATE POLICY "Admin can manage coupons" ON public.coupons FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Authenticated can read active coupons (needed for validation)
CREATE POLICY "Authenticated can read active coupons" ON public.coupons FOR SELECT TO authenticated
  USING (active = true);

-- Admin can view all coupon usage
CREATE POLICY "Admin can view coupon usage" ON public.coupon_usage FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Users can view own usage
CREATE POLICY "Users can view own coupon usage" ON public.coupon_usage FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- Users can insert own usage (via edge function with service role, but also allow direct)
CREATE POLICY "Users can insert own coupon usage" ON public.coupon_usage FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
