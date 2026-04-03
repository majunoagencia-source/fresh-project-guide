
CREATE TABLE public.subscription_renewals (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  plan_key text NOT NULL,
  months_added integer NOT NULL,
  previous_expires_at timestamp with time zone,
  new_expires_at timestamp with time zone NOT NULL,
  payment_id text,
  payment_method text NOT NULL DEFAULT 'pix',
  amount_paid numeric NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.subscription_renewals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own renewals"
ON public.subscription_renewals
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Admin can manage renewals"
ON public.subscription_renewals
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Service role can insert renewals"
ON public.subscription_renewals
FOR INSERT
TO authenticated
WITH CHECK (true);

CREATE INDEX idx_renewals_user_id ON public.subscription_renewals(user_id);
