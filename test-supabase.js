const { createClient } = require('@supabase/supabase-js');

// Replace with your Supabase credentials
const supabaseUrl = 'https://nwkzclsjqdicuneyicbk.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im53a3pjbHNqcWRpY3VuZXlpY2JrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjE5MjIxMDAsImV4cCI6MjA3NzQ5ODEwMH0.NcibnZU3CJohVQ6qcKl6TvqNMI_hgTspXgYcMY_eVlM';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function testConnection() {
  try {
    // Test database connection by querying the participants table
    const { data, error } = await supabase
      .from('participants')
      .select('id')
      .limit(1);

    if (error) {
      console.log('Database connection error:', error);
      return;
    }

    console.log('Database connection successful');
    
    // Test storage by listing files in the photos bucket
    const { data: storageData, error: storageError } = await supabase
      .storage
      .from('photos')
      .list();

    if (storageError) {
      console.log('Storage connection error:', storageError);
      return;
    }

    console.log('Storage connection successful');
  } catch (error) {
    console.log('General connection error:', error);
  }
}

testConnection();