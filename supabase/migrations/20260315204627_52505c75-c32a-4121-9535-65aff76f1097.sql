-- Add description to course_modules
ALTER TABLE public.course_modules ADD COLUMN IF NOT EXISTS description text;

-- Add cover_image to lessons
ALTER TABLE public.lessons ADD COLUMN IF NOT EXISTS cover_image text;

-- Create a module for Curso de Canva and assign orphan lessons
DO $$
DECLARE
  mod_id uuid;
BEGIN
  INSERT INTO public.course_modules (course_id, title, sort_order)
  VALUES ('a1000000-0000-0000-0000-000000000002', 'Introdução ao Canva', 1)
  RETURNING id INTO mod_id;
  
  UPDATE public.lessons 
  SET module_id = mod_id 
  WHERE course_id = 'a1000000-0000-0000-0000-000000000002' AND module_id IS NULL;
END;
$$;