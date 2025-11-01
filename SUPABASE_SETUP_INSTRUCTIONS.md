# Complete Supabase Setup Instructions

This document provides step-by-step instructions to set up your Supabase project for the form application.

## Prerequisites

1. A Supabase account (free tier available)
2. Your Supabase project URL and anon key
3. Access to your Supabase project dashboard

## Setup Steps

### 1. Environment Variables

First, make sure your `.env.local` file contains the correct Supabase credentials:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### 2. Run the Complete Setup Script

1. Go to your Supabase project dashboard
2. Navigate to the SQL Editor (left sidebar > SQL Editor)
3. Copy and paste the entire contents of `final-complete-supabase-setup.sql`:
   ```sql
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

   -- 8. VERIFY SETUP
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
   ```
4. Click "Run" to execute the script

### 3. Create Admin User

1. In your Supabase dashboard, go to Authentication > Users
2. Click "Invite User"
3. Enter the email and password for your admin account
4. Click "Invite User"

### 4. Verify Setup

After running the script, you should see:
1. A `participants` table in your database
2. A `photos` storage bucket
3. Proper policies for both table and storage

### 5. Test the Application

1. Restart your Next.js development server:
   ```bash
   npm run dev
   # or
   yarn dev
   ```

2. Visit your form page and try submitting a test entry

## Troubleshooting

### If you still get "Storage access denied" errors:

1. Check that the `photos` bucket exists and is public
2. Verify that all policies were created correctly
3. Make sure you're using the correct anon key in your environment variables

### If you get "Row level security" errors:

1. Verify that all table policies were created
2. Check that the policies are applied to the correct roles (anon, authenticated)

## Need Help?

If you continue to experience issues:
1. Check the browser console for detailed error messages
2. Verify your environment variables are correct
3. Ensure you ran the complete setup script