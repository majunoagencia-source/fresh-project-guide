-- 1. Centralizar a lógica de validação de plano para uso em RLS e Triggers
CREATE OR REPLACE FUNCTION public.is_plan_valid(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = _user_id
      AND active = true
      AND status = 'aprovado'
      AND (plan_expires_at IS NULL OR plan_expires_at > now())
      AND plan_type IN ('mensal', 'semestral', 'anual')
  ) OR public.has_role(_user_id, 'admin');
$$;

-- 2. Aplicar RLS Restritiva na tabela Profiles
-- Nota: Usamos AS RESTRICTIVE para que esta política seja um filtro OBRIGATÓRIO (AND) 
-- somado às políticas PERMISSIVE existentes.
DROP POLICY IF EXISTS "Enforce plan validity" ON public.profiles;
CREATE POLICY "Enforce plan validity"
ON public.profiles
AS RESTRICTIVE
FOR SELECT
TO authenticated
USING (
  (auth.uid() = id AND (active = true OR public.has_role(auth.uid(), 'admin')))
  OR public.has_role(auth.uid(), 'admin')
);

-- 3. Função para executar o bloqueio em massa de expirados
CREATE OR REPLACE FUNCTION public.run_expired_users_cleanup()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.profiles
  SET 
    status = 'bloqueado',
    active = false,
    updated_at = now()
  WHERE 
    plan_type IN ('mensal', 'semestral', 'anual')
    AND plan_expires_at < now()
    AND (status = 'aprovado' OR active = true)
    AND NOT public.has_role(id, 'admin');
END;
$$;

-- 4. Criar a rotina automática (Cron Job)
-- Habilitar extensões necessárias se não estiverem
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Agendar para rodar todo dia às 00:00 (Horário do servidor)
-- Se o pg_cron não estiver disponível via SQL (alguns ambientes Supabase limitam),
-- usaremos esta função para ser chamada via Edge Function ou Dashboard.
SELECT cron.schedule(
  'daily-expired-users-cleanup',
  '0 0 * * *',
  'SELECT public.run_expired_users_cleanup();'
);

-- 5. Execução Imediata: Corrigir usuários já vencidos
SELECT public.run_expired_users_cleanup();
