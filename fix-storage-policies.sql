-- ==========================================
-- Comprehensive Storage Policies Fix for Supabase
-- ==========================================

-- First, check if the photos bucket exists
SELECT * FROM storage.buckets WHERE id = 'photos';

-- If the bucket doesn't exist, create it
INSERT INTO storage.buckets (id, name, public)
VALUES ('photos', 'photos', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Remove any existing conflicting policies
DROP POLICY IF EXISTS "Anyone can upload photos" ON storage.objects;
DROP POLICY IF EXISTS "Public read access to photos" ON storage.objects;
DROP POLICY IF EXISTS "Allow anonymous uploads" ON storage.objects;
DROP POLICY IF EXISTS "Allow public read access" ON storage.objects;

-- Create comprehensive policies for all operations
-- Allow anonymous users to upload photos
CREATE POLICY "Allow anonymous uploads"
ON storage.objects FOR INSERT
TO anon
WITH CHECK (bucket_id = 'photos');

-- Allow public read access to photos
CREATE POLICY "Allow public read access"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'photos');

-- Allow authenticated users full access (for admin functionality)
CREATE POLICY "Allow authenticated full access"
ON storage.objects FOR ALL
TO authenticated
USING (bucket_id = 'photos')
WITH CHECK (bucket_id = 'photos');

-- Grant necessary permissions to all roles
GRANT ALL ON TABLE storage.objects TO anon;
GRANT ALL ON TABLE storage.objects TO authenticated;
GRANT ALL ON TABLE storage.objects TO public;

-- Verify the policies were created
SELECT * FROM pg_policy WHERE polname LIKE '%photos%';