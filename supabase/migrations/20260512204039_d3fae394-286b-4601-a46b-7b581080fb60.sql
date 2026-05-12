-- 1. Desbloquear a usuária
UPDATE public.profiles 
SET 
    status = 'aprovado',
    active = true,
    plan_type = 'mensal',
    plan_expires_at = (now() + interval '1 month')::timestamptz AT TIME ZONE 'UTC',
    plan_started_at = now(),
    subscription_source = 'mercado_pago',
    subscription_override = false,
    updated_at = now()
WHERE id = '8871dc4c-c838-42a5-a948-1df13cec4f57';

-- 2. Registrar no histórico de renovações
INSERT INTO public.subscription_renewals (
    user_id, 
    plan_key, 
    months_added, 
    previous_expires_at, 
    new_expires_at, 
    payment_id, 
    payment_method, 
    amount_paid
) 
SELECT 
    '8871dc4c-c838-42a5-a948-1df13cec4f57',
    'mensal',
    1,
    '2026-05-06 12:00:00+00', -- data anterior que vimos no profile
    (now() + interval '1 month')::timestamptz AT TIME ZONE 'UTC',
    '158949166522',
    'pix',
    29.90;

-- 3. Marcar os webhooks desse pagamento como processados
UPDATE public.processed_webhooks 
SET status = 'processed' 
WHERE payload::text LIKE '%158949166522%' AND status = 'rate_limited';

-- 4. Auto-matricular nos cursos ativos (garantia)
INSERT INTO public.enrollments (user_id, course_id)
SELECT '8871dc4c-c838-42a5-a948-1df13cec4f57', id
FROM public.courses
WHERE published = true
ON CONFLICT (user_id, course_id) DO NOTHING;
