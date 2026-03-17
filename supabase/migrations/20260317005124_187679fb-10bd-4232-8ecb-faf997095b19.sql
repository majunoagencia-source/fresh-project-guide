INSERT INTO public.enrollments (user_id, course_id)
SELECT p.id, 'a1000000-0000-0000-0000-000000000002'::uuid
FROM profiles p
WHERE p.plan_type IN ('mensal', 'semestral', 'anual')
  AND NOT EXISTS (
    SELECT 1 FROM enrollments e 
    WHERE e.user_id = p.id 
      AND e.course_id = 'a1000000-0000-0000-0000-000000000002'
  )