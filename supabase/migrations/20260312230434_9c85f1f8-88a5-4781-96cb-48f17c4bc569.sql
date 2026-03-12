ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pendente';

-- Update existing profiles: set active=true ones to 'aprovado', rest to 'pendente'
UPDATE public.profiles SET status = 'aprovado' WHERE active = true;
UPDATE public.profiles SET status = 'pendente' WHERE active = false;