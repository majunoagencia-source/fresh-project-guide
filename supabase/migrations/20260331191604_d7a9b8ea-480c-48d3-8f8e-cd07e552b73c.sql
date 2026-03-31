-- Add unique constraint on course_purchases
ALTER TABLE public.course_purchases
  ADD CONSTRAINT course_purchases_user_course_unique UNIQUE (user_id, course_id);

-- Sync existing enrollments into course_purchases (skip duplicates)
INSERT INTO public.course_purchases (user_id, course_id, lifetime, purchase_type)
SELECT e.user_id, e.course_id, true, 'admin'
FROM public.enrollments e
WHERE NOT EXISTS (
  SELECT 1 FROM public.course_purchases cp
  WHERE cp.user_id = e.user_id AND cp.course_id = e.course_id
);