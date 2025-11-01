-- ==========================================
-- MINIMAL BUCKET FIX FOR SUPABASE
-- Simplest possible fix for the bucket creation issue
-- ==========================================

-- 1. DELETE EXISTING PHOTOS BUCKET
DELETE FROM storage.buckets WHERE id = 'photos';

-- 2. CREATE NEW PHOTOS BUCKET
INSERT INTO storage.buckets (id, name, public)
VALUES ('photos', 'photos', true);

-- 3. REMOVE EXISTING POLICIES IF THEY EXIST
DROP POLICY IF EXISTS "Allow anonymous uploads" ON storage.objects;
DROP POLICY IF EXISTS "Allow public read access" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated full access" ON storage.objects;

-- 4. CREATE STORAGE POLICIES
-- Allow anonymous users to upload
CREATE POLICY "Allow anonymous uploads"
ON storage.objects FOR INSERT
TO anon
WITH CHECK (bucket_id = 'photos');

-- Allow public read access
CREATE POLICY "Allow public read access"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'photos');

-- Allow authenticated users full access
CREATE POLICY "Allow authenticated full access"
ON storage.objects FOR ALL
TO authenticated
USING (bucket_id = 'photos')
WITH CHECK (bucket_id = 'photos');

-- 5. GRANT PERMISSIONS
GRANT ALL ON TABLE storage.objects TO anon;
GRANT ALL ON TABLE storage.objects TO authenticated;
GRANT ALL ON TABLE storage.objects TO public;

-- 6. VERIFY BUCKET EXISTS
SELECT * FROM storage.buckets WHERE id = 'photos';

-- Success message
SELECT 'Minimal bucket fix completed! Try your form again.' as message;