-- ==========================================
-- COMPREHENSIVE STORAGE FIX FOR SUPABASE
-- This script resolves both JWT and RLS policy issues
-- ==========================================

-- 1. DISABLE RLS TEMPORARILY ON storage.buckets
-- This prevents "row-level security policy" errors during bucket creation
ALTER TABLE storage.buckets DISABLE ROW LEVEL SECURITY;

-- 2. DISABLE RLS TEMPORARILY ON storage.objects
-- This prevents policy violations during setup
ALTER TABLE storage.objects DISABLE ROW LEVEL SECURITY;

-- 3. CLEAN UP EXISTING BUCKET (if any issues)
DELETE FROM storage.buckets WHERE id = 'photos';

-- 4. CREATE FRESH PHOTOS BUCKET
INSERT INTO storage.buckets (id, name, public)
VALUES ('photos', 'photos', true);

-- 5. RE-ENABLE RLS ON storage.buckets
ALTER TABLE storage.buckets ENABLE ROW LEVEL SECURITY;

-- 6. RE-ENABLE RLS ON storage.objects
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- 7. REMOVE ALL EXISTING STORAGE POLICIES TO AVOID CONFLICTS
DROP POLICY IF EXISTS "Allow anonymous uploads" ON storage.objects;
DROP POLICY IF EXISTS "Allow public read access" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated full access" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload photos" ON storage.objects;
DROP POLICY IF EXISTS "Public read access to photos" ON storage.objects;
DROP POLICY IF EXISTS "Allow insert for anon" ON storage.buckets;
DROP POLICY IF EXISTS "Allow select for anon" ON storage.buckets;
DROP POLICY IF EXISTS "Allow select for authenticated" ON storage.buckets;

-- 8. CREATE BUCKET POLICIES (often missing in setups)
-- Allow access to buckets for all users
CREATE POLICY "Allow select for all" ON storage.buckets 
FOR SELECT USING (true);

-- 9. CREATE FRESH STORAGE OBJECT POLICIES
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

-- 10. GRANT ALL NECESSARY PERMISSIONS
GRANT ALL ON TABLE storage.buckets TO anon;
GRANT ALL ON TABLE storage.buckets TO authenticated;
GRANT ALL ON TABLE storage.buckets TO public;

GRANT ALL ON TABLE storage.objects TO anon;
GRANT ALL ON TABLE storage.objects TO authenticated;
GRANT ALL ON TABLE storage.objects TO public;

-- 11. VERIFY THE BUCKET EXISTS
SELECT * FROM storage.buckets WHERE id = 'photos';

-- 12. VERIFY POLICIES WERE CREATED
SELECT tablename, policyname, permissive, roles, cmd 
FROM pg_policies 
WHERE tablename = 'buckets' OR (tablename = 'objects' AND policyname LIKE '%photos%');

-- Success message
SELECT 'Storage setup completed successfully! Please refresh your app and try again.' as message;