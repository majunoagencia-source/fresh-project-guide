-- Add stable, friendly slugs to courses for canonical course URLs
CREATE OR REPLACE FUNCTION public.slugify(input text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT trim(both '-' FROM regexp_replace(
    translate(lower(coalesce(input, '')), 'áàâãäåéèêëíìîïóòôõöúùûüçñýÿ', 'aaaaaaeeeeiiiiooooouuuucnyy'),
    '[^a-z0-9]+',
    '-',
    'g'
  ));
$$;

ALTER TABLE public.courses
ADD COLUMN IF NOT EXISTS slug text;

CREATE OR REPLACE FUNCTION public.ensure_course_slug()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  base_slug text;
  candidate_slug text;
BEGIN
  IF NEW.id IS NULL THEN
    NEW.id := gen_random_uuid();
  END IF;

  IF NEW.slug IS NULL OR btrim(NEW.slug) = '' THEN
    base_slug := public.slugify(NEW.title);
  ELSE
    base_slug := public.slugify(NEW.slug);
  END IF;

  IF base_slug IS NULL OR base_slug = '' THEN
    base_slug := 'curso';
  END IF;

  candidate_slug := base_slug;

  IF EXISTS (
    SELECT 1
    FROM public.courses c
    WHERE lower(c.slug) = lower(candidate_slug)
      AND c.id <> NEW.id
  ) THEN
    candidate_slug := base_slug || '-' || left(replace(NEW.id::text, '-', ''), 8);
  END IF;

  NEW.slug := candidate_slug;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS ensure_course_slug_on_write ON public.courses;
CREATE TRIGGER ensure_course_slug_on_write
BEFORE INSERT OR UPDATE OF title, slug ON public.courses
FOR EACH ROW
EXECUTE FUNCTION public.ensure_course_slug();

WITH ranked_courses AS (
  SELECT
    id,
    public.slugify(title) AS base_slug,
    row_number() OVER (
      PARTITION BY public.slugify(title)
      ORDER BY created_at, id
    ) AS slug_rank
  FROM public.courses
)
UPDATE public.courses c
SET slug = CASE
  WHEN ranked_courses.slug_rank = 1 THEN NULLIF(ranked_courses.base_slug, '')
  ELSE NULLIF(ranked_courses.base_slug, '') || '-' || ranked_courses.slug_rank::text
END
FROM ranked_courses
WHERE ranked_courses.id = c.id
  AND (c.slug IS NULL OR btrim(c.slug) = '');

UPDATE public.courses
SET slug = 'curso-' || left(replace(id::text, '-', ''), 8)
WHERE slug IS NULL OR btrim(slug) = '';

ALTER TABLE public.courses
ALTER COLUMN slug SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS courses_slug_lower_uidx
ON public.courses (lower(slug));