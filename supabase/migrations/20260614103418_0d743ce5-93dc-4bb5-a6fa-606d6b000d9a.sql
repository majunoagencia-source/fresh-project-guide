
CREATE OR REPLACE FUNCTION public.get_admin_stats()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result jsonb;
BEGIN
  -- Admin-only
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  SELECT jsonb_build_object(
    'students', (SELECT COUNT(*) FROM public.profiles),

    -- Ativos: mesma lógica de is_plan_valid (sem incluir admins na contagem de "ativos pagantes")
    'active', (
      SELECT COUNT(*) FROM public.profiles p
      WHERE p.active = true
        AND p.status = 'aprovado'
        AND p.plan_type IN ('mensal','semestral','anual')
        AND (p.plan_expires_at IS NULL OR p.plan_expires_at > now())
    ),

    -- Expirados: plano pago com data vencida E ainda marcados como aprovados/ativos
    -- (deveriam ser 0 quando o cron de cleanup roda; quando >0, indica override ativo ou cron pendente)
    'expired', (
      SELECT COUNT(*) FROM public.profiles p
      WHERE p.plan_type IN ('mensal','semestral','anual')
        AND p.plan_expires_at IS NOT NULL
        AND p.plan_expires_at <= now()
        AND (p.status = 'aprovado' OR p.active = true)
        AND NOT public.has_role(p.id, 'admin')
    ),

    -- Bloqueados: status bloqueado OU active=false (fonte real de "sem acesso")
    'blocked', (
      SELECT COUNT(*) FROM public.profiles p
      WHERE (p.status = 'bloqueado' OR p.active = false)
        AND NOT public.has_role(p.id, 'admin')
    ),

    -- Sem plano (free)
    'free', (
      SELECT COUNT(*) FROM public.profiles p
      WHERE COALESCE(p.plan_type, 'free') = 'free'
        AND NOT public.has_role(p.id, 'admin')
    ),

    -- Override manual ativo (admin desbloqueou)
    'override', (
      SELECT COUNT(*) FROM public.profiles
      WHERE COALESCE(subscription_override, false) = true
    ),

    'admins', (SELECT COUNT(*) FROM public.user_roles WHERE role='admin'),
    'courses', (SELECT COUNT(*) FROM public.courses),
    'modules', (SELECT COUNT(*) FROM public.course_modules),
    'lessons', (SELECT COUNT(*) FROM public.lessons)
  ) INTO result;

  RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_admin_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_admin_stats() TO authenticated;
