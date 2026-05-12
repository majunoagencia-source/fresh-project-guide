
-- 1) Estender plano mensal da Clecia em +1 mês (additive, partindo do plan_expires_at atual)
UPDATE public.profiles
SET plan_expires_at = '2026-07-04 12:00:00+00',
    status = 'aprovado',
    active = true,
    plan_type = 'mensal',
    subscription_source = 'mercado_pago',
    subscription_override = false,
    provider_plan_type = 'mensal',
    provider_plan_expires_at = '2026-07-04 12:00:00+00',
    provider_subscription_status = 'approved_onetime',
    provider_synced_at = now(),
    updated_at = now()
WHERE id = '08d97f5b-a976-420d-8b61-8852c9da350c';

-- 2) Registrar histórico da renovação
INSERT INTO public.subscription_renewals
  (user_id, plan_key, months_added, previous_expires_at, new_expires_at, payment_id, payment_method, amount_paid)
VALUES
  ('08d97f5b-a976-420d-8b61-8852c9da350c', 'mensal', 1,
   '2026-06-04 12:00:00+00', '2026-07-04 12:00:00+00',
   '158961666316', 'pix', 0);

-- 3) Garantir matrícula em todos os cursos publicados
INSERT INTO public.enrollments (user_id, course_id)
SELECT '08d97f5b-a976-420d-8b61-8852c9da350c', id
FROM public.courses WHERE published = true
ON CONFLICT (user_id, course_id) DO NOTHING;

-- 4) Marcar evento como processado para o MP não tentar de novo
INSERT INTO public.processed_webhooks (provider_event_id, provider, status, payload)
VALUES ('manual_158961666316', 'mercado_pago', 'processed',
        '{"manual_recovery": true, "payment_id": "158961666316", "reason": "rate_limit_blocked"}'::jsonb)
ON CONFLICT (provider_event_id) DO NOTHING;
