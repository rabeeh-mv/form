import { createClient } from '@supabase/supabase-js';

// Replace these with your actual Supabase project credentials
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'YOUR_SUPABASE_URL';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'YOUR_SUPABASE_ANON_KEY';

// Ensure we have the required environment variables
if (!supabaseUrl || supabaseUrl === 'YOUR_SUPABASE_URL') {
  console.warn('Missing NEXT_PUBLIC_SUPABASE_URL environment variable');
}

if (!supabaseAnonKey || supabaseAnonKey === 'YOUR_SUPABASE_ANON_KEY') {
  console.warn('Missing NEXT_PUBLIC_SUPABASE_ANON_KEY environment variable');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Authentication functions
export const signIn = async (email: string, password: string) => {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    throw error;
  }

  return data;
};

export const signOut = async () => {
  const { error } = await supabase.auth.signOut();
  
  if (error) {
    throw error;
  }
};

export const getCurrentUser = async () => {
  const { data: { user } } = await supabase.auth.getUser();
  return user;
};

// Helper function to upload files to Supabase Storage
export const uploadFile = async (file: File, bucket: string, fileName: string) => {
  try {
    console.log('Attempting to upload file:', {
      fileName: fileName,
      fileSize: file.size,
      fileType: file.type,
      bucket: bucket
    });
    
    // First, verify Supabase client is properly initialized
    if (!supabase) {
      throw new Error('Supabase client not initialized. Check your environment variables.');
    }
    
    // Check if the bucket exists by trying to list its contents
    console.log('Checking if bucket exists...');
    const { data: bucketList, error: bucketListError } = await supabase.storage.listBuckets();
    
    if (bucketListError) {
      console.error('Error listing buckets:', bucketListError);
      throw new Error(`Failed to verify storage buckets: ${bucketListError.message}`);
    }
    
    const bucketExists = bucketList?.some(b => b.id === bucket);
    console.log('Bucket exists:', bucketExists);
    
    if (!bucketExists) {
      // Try to create the bucket automatically
      console.log('Attempting to create bucket...');
      const { data: createData, error: createError } = await supabase.storage.createBucket(bucket, {
        public: true
      });
      
      if (createError) {
        console.error('Error creating bucket:', createError);
        throw new Error(`Failed to create storage bucket "${bucket}". Please run the complete setup script from SUPABASE_SETUP_INSTRUCTIONS.md. Error: ${createError.message}`);
      }
      
      console.log('Bucket created successfully:', createData);
    }
    
    // Now try to upload the file
    console.log('Uploading file to bucket...');
    const { data, error } = await supabase.storage.from(bucket).upload(fileName, file, {
      cacheControl: '3600',
      upsert: false
    });

    if (error) {
      console.error('Supabase upload error details:', {
        message: error.message,
        error: error
      });
      
      // Handle specific error cases
      if (error.message?.includes('permission denied') || 
          error.message?.includes('Access denied') ||
          error.message?.includes('row-level security')) {
        throw new Error('Upload failed: Storage access denied. Please verify you ran the complete setup script and that all policies are correctly configured.');
      }
      
      if (error.message?.includes('Bucket not found')) {
        throw new Error(`Upload failed: Storage bucket "${bucket}" not found. Please run the complete setup script from SUPABASE_SETUP_INSTRUCTIONS.md`);
      }
      
      if (error.message?.includes('already exists')) {
        throw new Error(`Upload failed: File "${fileName}" already exists. Please try again with a different file.`);
      }
      
      throw new Error(`Upload failed: ${error.message || 'Unknown error occurred during upload'}`);
    }

    console.log('Upload successful, retrieving public URL...');
    
    // Get the public URL for the uploaded file
    const { data: publicUrlData } = supabase.storage.from(bucket).getPublicUrl(fileName);
    const publicUrl = publicUrlData.publicUrl;
    
    console.log('Public URL retrieved:', publicUrl);
    
    return {
      path: data.path,
      publicUrl: publicUrl
    };
  } catch (error: any) {
    console.error('Upload function error:', error);
    
    // Re-throw specific storage errors
    if (error.message?.includes('Storage access denied') || error.message?.includes('Bucket not found')) {
      throw error;
    }
    
    // Provide more descriptive error message
    const errorMessage = error.message || error.toString() || 'Unknown error in upload function';
    throw new Error(`Upload function failed: ${errorMessage}`);
  }
};

// Helper function to insert data into Supabase tables
export const insertData = async (table: string, data: any) => {
  console.log('Attempting insert to', table, 'with data:', data);
  try {
    // Verify client is initialized
    if (!supabase) {
      throw new Error('Supabase client not initialized');
    }
    
    const { data: result, error } = await supabase.from(table).insert(data).select();
    console.log('Insert result:', result, 'Error:', error);

    if (error) {
      console.error('Supabase insert error:', error);
      
      // Handle RLS policy violations specifically
      if (error.message?.includes('row-level security')) {
        throw new Error('Access denied: Row-level security policy violation. Please verify you ran the complete setup script.');
      }
      
      // Handle unique constraint violations
      if (error.message?.includes('duplicate key value violates unique constraint')) {
        if (error.message?.includes('phone_number')) {
          throw new Error('Phone number already registered. Please use a different phone number.');
        }
        throw new Error('Data already exists.');
      }
      
      throw new Error(`Data insert failed: ${error.message || 'Unknown error'}`);
    }

    return result;
  } catch (error: any) {
    console.error('Insert function error:', error);
    throw new Error(`Insert function failed: ${error.message || error.toString() || 'Unknown error'}`);
  }
};

// Helper function to fetch data from Supabase tables
export const fetchData = async (table: string, orderByColumn: string = 'submitted_at', ascending: boolean = false) => {
  // Verify client is initialized
  if (!supabase) {
    throw new Error('Supabase client not initialized');
  }
  
  const { data, error } = await supabase
    .from(table)
    .select('*')
    .order(orderByColumn, { ascending });

  if (error) {
    throw error;
  }

  return data;
};

// Helper function to list files in a Supabase Storage bucket
export const listFiles = async (bucket: string) => {
  // Verify client is initialized
  if (!supabase) {
    throw new Error('Supabase client not initialized');
  }
  
  const { data, error } = await supabase.storage.from(bucket).list();

  if (error) {
    throw error;
  }

  return data;
};

// Helper function to get download URL for a file in Supabase Storage
export const getDownloadUrl = async (bucket: string, fileName: string) => {
  // Verify client is initialized
  if (!supabase) {
    throw new Error('Supabase client not initialized');
  }
  
  const { data } = supabase.storage.from(bucket).getPublicUrl(fileName);
  return data.publicUrl;
};

// Helper function to compress image if it exceeds 5MB
export const compressImageIfNeeded = (file: File): Promise<File> => {
  return new Promise((resolve) => {
    console.log('Checking file size:', file.size);
    
    // If file is less than 5MB, return as is
    if (file.size <= 5 * 1024 * 1024) {
      console.log('File is small, no compression needed');
      resolve(file);
      return;
    }

    console.log('File is large, compressing...');
    
    // Compress image to target size (2MB)
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        // Create canvas to compress image
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          console.log('Could not get canvas context, returning original file');
          resolve(file); // Return original if context not available
          return;
        }

        // Calculate dimensions maintaining aspect ratio
        const maxWidth = 1920;
        const maxHeight = 1920;
        let { width, height } = img;
        
        if (width > height) {
          if (width > maxWidth) {
            height = (height * maxWidth) / width;
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = (width * maxHeight) / height;
            height = maxHeight;
          }
        }

        console.log('Resizing image to:', width, 'x', height);
        
        canvas.width = width;
        canvas.height = height;
        ctx.drawImage(img, 0, 0, width, height);

        // Start with quality 0.7 and adjust to reach target size
        let quality = 0.7;
        const targetSize = 2 * 1024 * 1024; // 2MB

        const compress = () => {
          console.log('Compressing with quality:', quality);
          
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                console.log('Compression failed, returning original file');
                resolve(file);
                return;
              }

              console.log('Compressed size:', blob.size);
              
              if (blob.size <= targetSize || quality <= 0.1) {
                // Create new file with compressed blob
                const compressedFile = new File([blob], file.name, {
                  type: 'image/jpeg',
                  lastModified: Date.now(),
                });
                console.log('Compression complete, final size:', compressedFile.size);
                resolve(compressedFile);
              } else {
                // Reduce quality and try again
                quality -= 0.1;
                console.log('Quality too high, reducing to:', quality);
                compress();
              }
            },
            'image/jpeg',
            quality
          );
        };

        compress();
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  });
};