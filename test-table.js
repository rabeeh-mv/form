const { createClient } = require('@supabase/supabase-js');

// Replace with your Supabase credentials
const supabaseUrl = 'https://nwkzclsjqdicuneyicbk.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im53a3pjbHNqcWRpY3VuZXlpY2JrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjE5MjIxMDAsImV4cCI6MjA3NzQ5ODEwMH0.NcibnZU3CJohVQ6qcKl6TvqNMI_hgTspXgYcMY_eVlM';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function testTable() {
  try {
    // Check if participants table exists and get its structure
    const { data, error } = await supabase
      .from('participants')
      .select('*')
      .limit(1);

    if (error) {
      console.log('Table error:', error);
      if (error.message.includes('relation "participants" does not exist')) {
        console.log('The participants table does not exist. Please create it using the SQL script.');
      }
      return;
    }

    console.log('Table exists and is accessible');
    console.log('Sample data:', data);
    
    // Test inserting a simple record
    const testRecord = {
      name: 'Test User',
      house_name: 'Test House',
      father_name: 'Test Father',
      whatsapp_number: '1234567890',
      phone_number: '1234567890',
      area_code: 'TEST',
      address: 'Test Address',
      job: 'Test Job',
      age: 30,
      photo_url: 'https://example.com/test.jpg',
      submitted_at: new Date().toISOString()
    };
    
    const { data: insertData, error: insertError } = await supabase
      .from('participants')
      .insert(testRecord)
      .select();

    if (insertError) {
      console.log('Insert error:', insertError);
      if (insertError.message.includes('permission denied')) {
        console.log('Check your Supabase RLS (Row Level Security) policies');
      }
      return;
    }

    console.log('Insert successful:', insertData);
    
    // Clean up the test record
    if (insertData && insertData[0] && insertData[0].id) {
      await supabase
        .from('participants')
        .delete()
        .eq('id', insertData[0].id);
      console.log('Test record cleaned up');
    }
  } catch (error) {
    console.log('General error:', error);
  }
}

testTable();