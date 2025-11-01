-- ==========================================
-- COMPLETE SUPABASE SETUP SCRIPT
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
-- Use UPSERT to handle existing bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('photos', 'photos', true)
ON CONFLICT (id) 
DO UPDATE SET 
  name = EXCLUDED.name,
  public = EXCLUDED.public;

-- 6. SET UP STORAGE POLICIES
-- Drop existing storage policies if they exist
DROP POLICY IF EXISTS "Allow anonymous uploads" ON storage.objects;
DROP POLICY IF EXISTS "Allow public read access" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated full access" ON storage.objects;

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

-- 8. CREATE ADMIN USER (Optional - do this in the Supabase Auth dashboard)
-- You'll need to manually create an admin user in the Supabase dashboard:
-- Go to Authentication > Users > Invite User
-- Enter email and password for your admin account

-- 9. VERIFY SETUP
-- Check that the table exists
SELECT * FROM participants LIMIT 1;

-- Check that the bucket exists
SELECT * FROM storage.buckets WHERE id = 'photos';

-- Check current policies
SELECT tablename, policyname, permissive, roles, cmd FROM pg_policies WHERE tablename = 'participants';
SELECT tablename, policyname, permissive, roles, cmd FROM pg_policies WHERE policyname LIKE '%photos%';

-- Check table RLS status
SELECT relname, relrowsecurity, relforcerowsecurity 
FROM pg_class 
WHERE relname = 'participants';