-- Create storage bucket for photos if it doesn't exist
INSERT INTO storage.buckets (id, name, public)
VALUES ('photos', 'photos', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Anyone can upload photos" ON storage.objects;
DROP POLICY IF EXISTS "Public read access to photos" ON storage.objects;

-- Create policies for photo uploads and access
CREATE POLICY "Anyone can upload photos"
ON storage.objects FOR INSERT
TO anon
WITH CHECK (bucket_id = 'photos');

CREATE POLICY "Public read access to photos"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'photos');