-- ==========================================
-- Supabase Setup Script for Form Application
-- ==========================================

-- 1. Enable Row Level Security on participants table
alter table if exists participants enable row level security;

-- 2. Create RLS policies for participants table
-- Allow anonymous users to insert data (for public form submissions)
drop policy if exists "Allow anon users to insert participants" on participants;
create policy "Allow anon users to insert participants" 
on participants 
for insert 
to anon 
with check (true);

-- Allow authenticated users to read all data (for admin dashboard)
drop policy if exists "Allow authenticated users to read participants" on participants;
create policy "Allow authenticated users to read participants" 
on participants 
for select 
to authenticated 
using (true);

-- 3. Storage bucket setup
-- Note: Storage policies cannot be set via SQL and must be configured in the Supabase dashboard
-- First, ensure the 'photos' bucket exists
-- Then, go to Storage > Buckets > photos > Policies and set:
-- INSERT: Available to anon (for public form submissions)
-- SELECT: Available to authenticated (for admin access)

-- Alternative: If you want to manage storage policies via SQL (Supabase Edge Functions required)
-- This would require creating a custom function, which is more complex

-- 5. Optional: Add a unique constraint on phone_number to prevent duplicates
-- Uncomment the following lines if you want to enforce unique phone numbers at database level
-- alter table participants 
-- add constraint unique_phone_number unique (phone_number);

-- 6. Verify the setup
-- Check current policies
select * from pg_policy where polrelid = 'participants'::regclass;

-- Check RLS status
select relname, relrowsecurity, relforcerowsecurity 
from pg_class 
where relname = 'participants';