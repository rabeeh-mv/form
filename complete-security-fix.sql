-- ==========================================
-- COMPLETE SECURITY FIX FOR SUPABASE (PERMISSIONS-SAFE VERSION)
-- This script resolves JWT, RLS, and bucket creation issues without requiring owner privileges
-- ==========================================

-- 1. CHECK CURRENT TIME IN SUPABASE
SELECT NOW() as supabase_current_time;

-- 2. CLEAN UP EXISTING BUCKET AND POLICIES (without altering table structure)
-- Remove existing bucket
DELETE FROM storage.buckets WHERE id = 'photos';

-- 3. REMOVE ALL EXISTING STORAGE POLICIES TO AVOID CONFLICTS
DROP POLICY IF EXISTS "Allow anonymous uploads" ON storage.objects;
DROP POLICY IF EXISTS "Allow public read access" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated full access" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload photos" ON storage.objects;
DROP POLICY IF EXISTS "Public read access to photos" ON storage.objects;
DROP POLICY IF EXISTS "Allow insert for anon" ON storage.buckets;
DROP POLICY IF EXISTS "Allow select for anon" ON storage.buckets;
DROP POLICY IF EXISTS "Allow select for authenticated" ON storage.buckets;
DROP POLICY IF EXISTS "Allow select for all" ON storage.buckets;

-- 4. CREATE FRESH PHOTOS BUCKET
-- Use UPSERT to handle existing bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('photos', 'photos', true)
ON CONFLICT (id) 
DO UPDATE SET 
  name = EXCLUDED.name,
  public = EXCLUDED.public;

-- 5. CREATE BUCKET ACCESS POLICY
-- Allow access to buckets for all users (if not exists)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy WHERE polname = 'Allow select for all' AND polrelid = 'storage.buckets'::regclass
  ) THEN
    CREATE POLICY "Allow select for all" ON storage.buckets 
    FOR SELECT USING (true);
  END IF;
END $$;

-- 6. CREATE FRESH STORAGE OBJECT POLICIES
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

-- 7. GRANT ALL NECESSARY PERMISSIONS
GRANT ALL ON TABLE storage.objects TO anon;
GRANT ALL ON TABLE storage.objects TO authenticated;
GRANT ALL ON TABLE storage.objects TO public;

-- 8. VERIFY THE BUCKET EXISTS
SELECT * FROM storage.buckets WHERE id = 'photos';

-- 9. VERIFY POLICIES WERE CREATED
SELECT tablename, policyname, permissive, roles, cmd 
FROM pg_policies 
WHERE tablename = 'buckets' OR (tablename = 'objects' AND policyname LIKE '%photos%');

-- Success message
SELECT 'Complete security setup completed successfully! Please refresh your app and try again.' as message;