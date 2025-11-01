-- ==========================================
-- TARGETED BUCKET FIX FOR SUPABASE (SIMPLIFIED VERSION)
-- Specifically addresses the "new row violates row-level security policy" error
-- ==========================================

-- 1. CHECK IF BUCKET ALREADY EXISTS
SELECT 'Existing buckets:' as info, * FROM storage.buckets;

-- 2. CLEAN UP ANY EXISTING BUCKET AND POLICIES
DELETE FROM storage.buckets WHERE id = 'photos';

-- 3. REMOVE ALL POLICIES ON BOTH TABLES
DROP POLICY IF EXISTS "Allow anonymous uploads" ON storage.objects;
DROP POLICY IF EXISTS "Allow public read access" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated full access" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload photos" ON storage.objects;
DROP POLICY IF EXISTS "Public read access to photos" ON storage.objects;
DROP POLICY IF EXISTS "Select all buckets" ON storage.buckets;
DROP POLICY IF EXISTS "Allow select for all" ON storage.buckets;

-- 4. CREATE THE PHOTOS BUCKET
-- Use UPSERT to handle conflicts
INSERT INTO storage.buckets (id, name, public)
VALUES ('photos', 'photos', true)
ON CONFLICT (id) 
DO UPDATE SET 
  name = EXCLUDED.name,
  public = EXCLUDED.public;

-- 5. CREATE BUCKET ACCESS POLICY
-- Allow access to buckets for all users
CREATE POLICY "Select all buckets" ON storage.buckets
FOR SELECT USING (true);

-- Grant access to buckets
GRANT ALL ON TABLE storage.buckets TO anon;
GRANT ALL ON TABLE storage.buckets TO authenticated;
GRANT ALL ON TABLE storage.buckets TO public;

-- 6. SET UP OBJECT POLICIES
-- Allow anonymous users to upload photos (for public form submissions)
CREATE POLICY "Allow anonymous uploads"
ON storage.objects FOR INSERT
TO anon
WITH CHECK (bucket_id = 'photos');

-- Allow public read access to photos (for viewing submissions)
CREATE POLICY "Allow public read access"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'photos');

-- Allow authenticated users full access to photos (for admin management)
CREATE POLICY "Allow authenticated full access"
ON storage.objects FOR ALL
TO authenticated
USING (bucket_id = 'photos')
WITH CHECK (bucket_id = 'photos');

-- 7. GRANT PERMISSIONS ON OBJECTS
GRANT ALL ON TABLE storage.objects TO anon;
GRANT ALL ON TABLE storage.objects TO authenticated;
GRANT ALL ON TABLE storage.objects TO public;

-- 8. VERIFY SETUP
-- Check that the bucket was created
SELECT 'Final bucket status:' as info, * FROM storage.buckets WHERE id = 'photos';

-- Check that policies exist
SELECT 'Active policies:' as info, tablename, policyname, permissive, roles, cmd 
FROM pg_policies 
WHERE tablename IN ('buckets', 'objects') 
AND (policyname LIKE '%photos%' OR tablename = 'buckets');

-- Success message
SELECT 'Targeted bucket fix completed successfully! The "row-level security policy" error should now be resolved.' as message;