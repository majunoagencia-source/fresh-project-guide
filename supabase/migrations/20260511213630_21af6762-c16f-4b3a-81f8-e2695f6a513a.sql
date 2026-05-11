-- 1. Fixing lead_form_responses PII leak
DROP POLICY IF EXISTS "Enable read access for authenticated users" ON public.lead_form_responses;
DROP POLICY IF EXISTS "Enable delete access for authenticated users" ON public.lead_form_responses;

CREATE POLICY "Admin can view all lead responses" 
ON public.lead_form_responses FOR SELECT 
TO authenticated 
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admin can delete lead responses" 
ON public.lead_form_responses FOR DELETE 
TO authenticated 
USING (public.has_role(auth.uid(), 'admin'));

-- 2. Adjusting profiles restrictive policy
DROP POLICY IF EXISTS "Enforce plan validity" ON public.profiles;
CREATE POLICY "Enforce plan validity"
ON public.profiles
AS RESTRICTIVE
FOR SELECT
TO authenticated
USING (
    (auth.uid() = id) OR -- User can always see their own row
    has_role(auth.uid(), 'admin'::app_role) -- Admin can see everyone
);

-- 3. Storage listing protection
DROP POLICY IF EXISTS "Public can view covers" ON storage.objects;

-- 4. System logs - ensure service_role can insert and admin can view
ALTER TABLE public.system_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "No manual log insertion" ON public.system_logs;
CREATE POLICY "Admin can view logs" ON public.system_logs FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'));
