-- 1. Dashboard de Métricas de Usuários e Assinaturas
CREATE OR REPLACE VIEW public.dashboard_business_metrics
WITH (security_invoker=on) AS
SELECT 
    (SELECT count(*) FROM public.profiles) as total_users,
    (SELECT count(*) FROM public.profiles WHERE status = 'aprovado' AND active = true AND (plan_expires_at IS NULL OR plan_expires_at > now())) as active_subscribers,
    (SELECT count(*) FROM public.profiles WHERE status = 'bloqueado' OR active = false) as blocked_users,
    (SELECT count(*) FROM public.profiles WHERE plan_expires_at < now() AND status = 'aprovado') as expired_not_blocked_visual, -- Deve ser 0 após nosso hardening
    (SELECT count(*) FROM public.subscription_renewals WHERE created_at > now() - interval '30 days') as renewals_last_30_days,
    (SELECT sum(amount_paid) FROM public.subscription_renewals WHERE created_at > now() - interval '30 days') as revenue_last_30_days;

-- 2. Monitor de Saúde de Pagamentos
CREATE OR REPLACE VIEW public.dashboard_payment_health
WITH (security_invoker=on) AS
SELECT 
    date_trunc('day', created_at) as day,
    status,
    count(*) as count
FROM public.processed_webhooks
WHERE created_at > now() - interval '30 days'
GROUP BY 1, 2
ORDER BY 1 DESC;

-- 3. Monitor de Segurança (Tentativas de Invasão / Bloqueios RLS)
CREATE OR REPLACE VIEW public.dashboard_security_alerts
WITH (security_invoker=on) AS
SELECT 
    level,
    category,
    message,
    metadata,
    created_at
FROM public.system_logs
WHERE level IN ('warn', 'error', 'security')
ORDER BY created_at DESC
LIMIT 100;

-- 4. Garantir que apenas Admins vejam os Dashboards
ALTER VIEW public.dashboard_business_metrics SET (security_invoker=on);
ALTER VIEW public.dashboard_payment_health SET (security_invoker=on);
ALTER VIEW public.dashboard_security_alerts SET (security_invoker=on);

-- Políticas RLS para as Views (Indiretas via permissão de leitura)
-- Nota: Security Invoker garante que o usuário precisa ter permissão nas tabelas base.
-- Como já protegemos as tabelas base para Admins, as views herdam essa segurança.
