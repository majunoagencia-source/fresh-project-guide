INSERT INTO public.user_roles (user_id, role)
VALUES ('9cd5aba8-0824-4ec1-9c51-426a66d43761', 'admin')
ON CONFLICT (user_id, role) DO NOTHING;