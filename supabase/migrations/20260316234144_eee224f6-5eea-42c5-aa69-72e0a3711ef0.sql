
-- Update default status for new profiles from 'pendente' to 'aprovado'
ALTER TABLE public.profiles ALTER COLUMN status SET DEFAULT 'aprovado';
ALTER TABLE public.profiles ALTER COLUMN active SET DEFAULT true;

-- Update the handle_new_user function to set status=aprovado and active=true
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.profiles (id, name, email, status, active)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'name', ''), NEW.email, 'aprovado', true);
  RETURN NEW;
END;
$function$;
