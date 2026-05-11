-- 1. Habilitar RLS nas novas tabelas
ALTER TABLE public.processed_webhooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_logs ENABLE ROW LEVEL SECURITY;

-- 2. Políticas para processed_webhooks (Apenas Admins podem ver)
DROP POLICY IF EXISTS "Admins can view webhooks" ON public.processed_webhooks;
CREATE POLICY "Admins can view webhooks"
ON public.processed_webhooks
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- 3. Políticas para rate_limit_logs (Bloqueio total - apenas funções do sistema acessam via Security Definer)
DROP POLICY IF EXISTS "No direct access to rate limits" ON public.rate_limit_logs;
CREATE POLICY "No direct access to rate limits"
ON public.rate_limit_logs
FOR ALL
TO public
USING (false);

-- 4. Políticas para system_logs (Admins podem ver tudo, usuários podem ver seus próprios logs de sistema se houver)
DROP POLICY IF EXISTS "Admins can view all system logs" ON public.system_logs;
CREATE POLICY "Admins can view all system logs"
ON public.system_logs
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR auth.uid() = user_id);

-- Bloquear inserção manual via API
DROP POLICY IF EXISTS "No manual log insertion" ON public.system_logs;
CREATE POLICY "No manual log insertion"
ON public.system_logs
FOR INSERT
TO authenticated
WITH CHECK (false);
