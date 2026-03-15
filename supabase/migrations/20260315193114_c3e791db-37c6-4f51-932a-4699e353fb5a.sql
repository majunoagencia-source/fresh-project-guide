
-- Create storage bucket for course covers
INSERT INTO storage.buckets (id, name, public) VALUES ('course-covers', 'course-covers', true);

-- Allow authenticated users to upload
CREATE POLICY "Admin can upload covers" ON storage.objects FOR INSERT TO authenticated WITH CHECK (
  bucket_id = 'course-covers' AND public.has_role(auth.uid(), 'admin')
);

-- Allow authenticated users to update
CREATE POLICY "Admin can update covers" ON storage.objects FOR UPDATE TO authenticated USING (
  bucket_id = 'course-covers' AND public.has_role(auth.uid(), 'admin')
);

-- Allow authenticated users to delete
CREATE POLICY "Admin can delete covers" ON storage.objects FOR DELETE TO authenticated USING (
  bucket_id = 'course-covers' AND public.has_role(auth.uid(), 'admin')
);

-- Allow public read
CREATE POLICY "Public can view covers" ON storage.objects FOR SELECT TO public USING (
  bucket_id = 'course-covers'
);
