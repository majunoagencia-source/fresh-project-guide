-- Aprovar perfil do admin
UPDATE public.profiles SET status = 'aprovado', active = true WHERE id = '3da1fc86-ac47-4642-83de-95780f6929ca';

-- Atribuir role de admin
INSERT INTO public.user_roles (user_id, role) VALUES ('3da1fc86-ac47-4642-83de-95780f6929ca', 'admin') ON CONFLICT (user_id, role) DO NOTHING;