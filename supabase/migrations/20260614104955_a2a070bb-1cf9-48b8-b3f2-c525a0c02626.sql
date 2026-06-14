
CREATE OR REPLACE FUNCTION public.get_business_health_metrics()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result jsonb;
BEGIN
  SELECT jsonb_build_object(
    'generated_at', now(),
    'profiles', jsonb_build_object(
      'total',    (SELECT COUNT(*) FROM profiles),
      'active',   (SELECT COUNT(*) FROM profiles p
                   WHERE p.active=true AND p.status='aprovado'
                     AND p.plan_type IN ('mensal','semestral','anual')
                     AND (p.plan_expires_at IS NULL OR p.plan_expires_at > now())),
      'expired',  (SELECT COUNT(*) FROM profiles p
                   WHERE p.plan_type IN ('mensal','semestral','anual')
                     AND p.plan_expires_at IS NOT NULL AND p.plan_expires_at <= now()
                     AND (p.status='aprovado' OR p.active=true)
                     AND NOT has_role(p.id,'admin')),
      'blocked',  (SELECT COUNT(*) FROM profiles p
                   WHERE (p.status='bloqueado' OR p.active=false)
                     AND NOT has_role(p.id,'admin')),
      'free',     (SELECT COUNT(*) FROM profiles p
                   WHERE COALESCE(p.plan_type,'free')='free'
                     AND NOT has_role(p.id,'admin')),
      'override', (SELECT COUNT(*) FROM profiles WHERE COALESCE(subscription_override,false)=true),
      'admins',   (SELECT COUNT(*) FROM user_roles WHERE role='admin'),
      'signups_24h', (SELECT COUNT(*) FROM profiles WHERE created_at > now() - interval '24 hours')
    ),
    'webhooks', jsonb_build_object(
      'pending',       (SELECT COUNT(*) FROM processed_webhooks WHERE status='pending'),
      'retrying',      (SELECT COUNT(*) FROM processed_webhooks WHERE status='retrying'),
      'failed',        (SELECT COUNT(*) FROM processed_webhooks WHERE status IN ('failed','security_failed','not_approved','no_user_found')),
      'ignored',       (SELECT COUNT(*) FROM processed_webhooks WHERE status='ignored'),
      'processed_24h', (SELECT COUNT(*) FROM processed_webhooks WHERE status='processed' AND created_at > now() - interval '24 hours'),
      'received_24h',  (SELECT COUNT(*) FROM processed_webhooks WHERE created_at > now() - interval '24 hours')
    ),
    'alerts', jsonb_build_object(
      'open',          (SELECT COUNT(*) FROM system_alerts WHERE COALESCE(resolved,false)=false),
      'open_critical', (SELECT COUNT(*) FROM system_alerts WHERE COALESCE(resolved,false)=false AND severity='critical')
    ),
    'revenue_24h', jsonb_build_object(
      'renewals_count',   (SELECT COUNT(*) FROM subscription_renewals WHERE created_at > now() - interval '24 hours'),
      'renewals_amount',  (SELECT COALESCE(SUM(amount_paid),0) FROM subscription_renewals WHERE created_at > now() - interval '24 hours'),
      'course_purchases', (SELECT COUNT(*) FROM course_purchases WHERE created_at > now() - interval '24 hours'),
      'coupon_uses',      (SELECT COUNT(*) FROM coupon_usage WHERE created_at > now() - interval '24 hours')
    )
  ) INTO result;
  RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_business_health_metrics() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_business_health_metrics() TO service_role, authenticated;
