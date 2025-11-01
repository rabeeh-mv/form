-- ==========================================
-- FINAL COMPLETE SUPABASE SETUP SCRIPT
-- This script includes all necessary components for the form application to work properly
-- ==========================================

-- 1. CREATE PARTICIPANTS TABLE
CREATE TABLE IF NOT EXISTS participants (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  house_name TEXT NOT NULL,
  father_name TEXT NOT NULL,
  whatsapp_number TEXT NOT NULL,
  phone_number TEXT NOT NULL UNIQUE,
  area_code TEXT NOT NULL,
  address TEXT NOT NULL,
  job TEXT NOT NULL,
  age INTEGER NOT NULL,
  photo_url TEXT NOT NULL,
  submitted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. ENABLE ROW LEVEL SECURITY
ALTER TABLE participants ENABLE ROW LEVEL SECURITY;

-- 3. SET UP TABLE POLICIES
-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Allow anonymous inserts" ON participants;
DROP POLICY IF EXISTS "Allow authenticated reads" ON participants;
DROP POLICY IF EXISTS "Allow authenticated full access" ON participants;
DROP POLICY IF EXISTS "Anyone can insert participants" ON participants;
DROP POLICY IF EXISTS "Admins can read all participants" ON participants;

-- Allow anonymous users to insert data (for public form submissions)
CREATE POLICY "Allow anonymous inserts"
ON participants FOR INSERT
TO anon
WITH CHECK (true);

-- Allow authenticated users to read all data (for admin dashboard)
CREATE POLICY "Allow authenticated reads"
ON participants FOR SELECT
TO authenticated
USING (true);

-- Allow authenticated users to update/delete (for admin management)
CREATE POLICY "Allow authenticated full access"
ON participants FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

-- 4. GRANT TABLE PERMISSIONS
GRANT ALL ON TABLE participants TO anon;
GRANT ALL ON TABLE participants TO authenticated;

-- 5. SET UP STORAGE BUCKET
-- First, clean up any existing conflicting bucket
DELETE FROM storage.buckets WHERE id = 'photos';

-- Create new photos bucket with proper settings
INSERT INTO storage.buckets (id, name, public)
VALUES ('photos', 'photos', true);

-- 6. SET UP STORAGE POLICIES
-- Drop ALL existing storage policies to avoid conflicts
DROP POLICY IF EXISTS "Allow anonymous uploads" ON storage.objects;
DROP POLICY IF EXISTS "Allow public read access" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated full access" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload photos" ON storage.objects;
DROP POLICY IF EXISTS "Public read access to photos" ON storage.objects;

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

-- 7. GRANT STORAGE PERMISSIONS
GRANT ALL ON TABLE storage.objects TO anon;
GRANT ALL ON TABLE storage.objects TO authenticated;
GRANT ALL ON TABLE storage.objects TO public;

-- 8. CREATE TRIGGER FUNCTION FOR AUTO-DELETING OLD PARTICIPANTS (Optional)
-- Uncomment the following if you want to automatically delete old submissions
/*
CREATE OR REPLACE FUNCTION delete_old_participants()
RETURNS TRIGGER AS $$
BEGIN
  -- Delete participants older than 30 days
  DELETE FROM participants WHERE submitted_at < NOW() - INTERVAL '30 days';
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER delete_old_participants_trigger
AFTER INSERT ON participants
EXECUTE FUNCTION delete_old_participants();
*/

-- 9. VERIFY SETUP
-- Check that the table exists
SELECT 'Participants table exists' as status, COUNT(*) as row_count FROM participants;

-- Check that the bucket exists
SELECT 'Photos bucket exists' as status, * FROM storage.buckets WHERE id = 'photos';

-- Check current policies
SELECT 'Table policies' as type, tablename, policyname, permissive, roles, cmd 
FROM pg_policies 
WHERE tablename = 'participants';

SELECT 'Storage policies' as type, tablename, policyname, permissive, roles, cmd 
FROM pg_policies 
WHERE tablename = 'objects' AND policyname LIKE '%photos%';

-- Check table RLS status
SELECT 'RLS status' as type, relname, relrowsecurity, relforcerowsecurity 
FROM pg_class 
WHERE relname = 'participants';

-- Check storage permissions
SELECT 'Storage permissions' as type, grantee, privilege_type 
FROM information_schema.role_table_grants 
WHERE table_name = 'objects' AND table_schema = 'storage';

-- Final success message
SELECT 'Setup completed successfully! Your form application should now work properly.' as message;