-- Garantir privilégios de administrador para a conta solicitada
WITH target_user AS (
  SELECT id
  FROM auth.users
  WHERE email = 'admmaxsuel@gmail.com'
  LIMIT 1
)
UPDATE public.profiles p
SET status = 'aprovado',
    active = true
WHERE p.id IN (SELECT id FROM target_user);

WITH target_user AS (
  SELECT id
  FROM auth.users
  WHERE email = 'admmaxsuel@gmail.com'
  LIMIT 1
)
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::public.app_role
FROM target_user
ON CONFLICT (user_id, role) DO NOTHING;