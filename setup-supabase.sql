-- Create participants table if it doesn't exist
CREATE TABLE IF NOT EXISTS participants (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  house_name TEXT NOT NULL,
  father_name TEXT NOT NULL,
  whatsapp_number TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  area_code TEXT NOT NULL,
  address TEXT NOT NULL,
  job TEXT NOT NULL,
  age INTEGER NOT NULL,
  photo_url TEXT NOT NULL,
  submitted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE participants ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Anyone can insert participants" ON participants;
DROP POLICY IF EXISTS "Admins can read all participants" ON participants;

-- Create policies
CREATE POLICY "Anyone can insert participants" 
ON participants FOR INSERT 
TO anon 
WITH CHECK (true);

CREATE POLICY "Admins can read all participants" 
ON participants FOR SELECT 
TO authenticated 
USING (true);

-- Grant necessary permissions
GRANT ALL ON TABLE participants TO anon;
GRANT ALL ON TABLE participants TO authenticated;