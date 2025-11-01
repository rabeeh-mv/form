'use client';
import { useState, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { supabase, uploadFile, insertData, compressImageIfNeeded } from '../lib/supabase';

const schema = yup.object({
  name: yup.string().required('Name is required'),
  houseName: yup.string().required('House name is required'),
  fatherName: yup.string().required('Father name is required'),
  whatsappNumber: yup.string()
    .matches(/^[0-9]{10,15}$/, 'Invalid WhatsApp number')
    .required('WhatsApp number is required'),
  phoneNumber: yup.string()
    .matches(/^[0-9]{10,15}$/, 'Invalid phone number')
    .required('Phone number is required'),
  areaCode: yup.string().required('Area code is required'),
  address: yup.string().required('Address is required'),
  job: yup.string().required('Job is required'),
  age: yup.number()
    .typeError('Age must be a number')
    .positive('Age must be positive')
    .integer('Age must be an integer')
    .min(1, 'Age must be at least 1')
    .max(120, 'Age must be less than 120')
    .required('Age is required'),
  photo: yup.mixed().required('Photo is required'),
});

type FormData = yup.InferType<typeof schema>;

export default function FormPage() {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [croppedImage, setCroppedImage] = useState<Blob | null>(null);
  const [croppedPreview, setCroppedPreview] = useState<string | null>(null);
  const [showCropModal, setShowCropModal] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [cropPosition, setCropPosition] = useState({ x: 50, y: 50 }); // Center position in percentage
  const [zoom, setZoom] = useState(1);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const { register, handleSubmit, reset, setValue, formState: { errors } } = useForm<FormData>({
    resolver: yupResolver(schema),
  });

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        setImagePreview(reader.result as string);
        setCropPosition({ x: 50, y: 50 }); // Reset to center
        setZoom(1); // Reset zoom
        setShowCropModal(true);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCrop = () => {
    if (!imageRef.current || !canvasRef.current || !containerRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const img = imageRef.current;
    const container = containerRef.current;

    if (!ctx) return;

    // Get container dimensions
    const containerRect = container.getBoundingClientRect();
    const containerW = containerRect.width;
    const containerH = containerRect.height;

    // Get image layout dimensions (unzoomed fitted size)
    const displayW = img.offsetWidth;
    const displayH = img.offsetHeight;

    // Compute centering offsets in container space
    const offsetX = (containerW - displayW) / 2;
    const offsetY = (containerH - displayH) / 2;

    // Scales from display to natural (should be equal for object-contain)
    const scaleX = img.naturalWidth / displayW;
    const scaleY = img.naturalHeight / displayH;

    // Crop size in screen pixels
    const cropSize = 300;

    // Center position in screen pixels
    const centerScreenX = containerW * (cropPosition.x / 100);
    const centerScreenY = containerH * (cropPosition.y / 100);

    // Map to wrapper local coordinates (account for zoom scale)
    const centerLocalX = centerScreenX / zoom;
    const centerLocalY = centerScreenY / zoom;

    // Map to image local coordinates (subtract offsets)
    let centerImgX = centerLocalX - offsetX;
    let centerImgY = centerLocalY - offsetY;

    // Clamp to image bounds
    centerImgX = Math.max(0, Math.min(displayW, centerImgX));
    centerImgY = Math.max(0, Math.min(displayH, centerImgY));

    // Map to natural image coordinates
    const centerNaturalX = (centerImgX / displayW) * img.naturalWidth;
    const centerNaturalY = (centerImgY / displayH) * img.naturalHeight;

    // Half crop dimensions in natural coordinates (scale by effective factor)
    const halfCropW = (cropSize / 2) * (scaleX / zoom);
    const halfCropH = (cropSize / 2) * (scaleY / zoom);

    // Calculate start position
    let startX = centerNaturalX - halfCropW;
    let startY = centerNaturalY - halfCropH;

    // Clamp start to ensure full crop fits
    const fullCropW = 2 * halfCropW;
    const fullCropH = 2 * halfCropH;
    startX = Math.max(0, Math.min(img.naturalWidth - fullCropW, startX));
    startY = Math.max(0, Math.min(img.naturalHeight - fullCropH, startY));

    // Set canvas to output size
    const outputSize = 400;
    canvas.width = outputSize;
    canvas.height = outputSize;

    // Draw cropped and scaled image
    ctx.drawImage(
      img,
      startX,
      startY,
      fullCropW,
      fullCropH,
      0,
      0,
      outputSize,
      outputSize
    );

    canvas.toBlob((blob) => {
      if (blob) {
        setCroppedImage(blob);
        setCroppedPreview(canvas.toDataURL('image/jpeg', 0.9));
        setValue('photo', blob);
        setShowCropModal(false);
      }
    }, 'image/jpeg', 0.9);
  };

  const onSubmit = async (data: FormData) => {
    setUploading(true);
    try {
      // Upload photo with phone number as filename
      const photoBlob = croppedImage || data.photo;
      const fileName = `${data.phoneNumber}.jpg`;
      let file = new File([photoBlob as Blob], fileName, { type: 'image/jpeg' });
      
      // Compress image if it exceeds 5MB
      file = await compressImageIfNeeded(file);
      
      // Upload to Supabase Storage
      const { publicUrl } = await uploadFile(file, 'photos', fileName);

      // Check if phone number already exists
      const { data: existing, error: checkError } = await supabase
        .from('participants')
        .select('id')
        .eq('phone_number', data.phoneNumber)
        .single();

      if (checkError && checkError.code !== 'PGRST116') {  // PGRST116 = no rows found, ignore
        throw checkError;
      }

      if (existing) {
        throw new Error('Phone number already registered. Please use a different number or contact support.');
      }

      // Save form data to Supabase Database
      await insertData('participants', {
        name: data.name,
        house_name: data.houseName,
        father_name: data.fatherName,
        whatsapp_number: data.whatsappNumber,
        phone_number: data.phoneNumber,
        area_code: data.areaCode,
        address: data.address,
        job: data.job,
        age: data.age,
        photo_url: publicUrl,
        submitted_at: new Date(),
      });

      alert('Form submitted successfully!');
      reset();
      setProgress(0);
      setImagePreview(null);
      setCroppedImage(null);
    } catch (error: any) {
      console.error('Submission error:', error);
      let errorMessage = 'Submission failed!';
      
      // Provide more specific error messages
      if (error.message?.includes('already registered')) {
        errorMessage += ` Error: ${error.message}`;
      } else if (error.message?.includes('unique constraint')) {
        errorMessage += ' Error: Phone number already in use. Try a different one.';
      } else if (error.message) {
        errorMessage += ' Error: ' + error.message;
      } else if (error.toString() !== '[object Object]') {
        errorMessage += ' Error: ' + error.toString();
      }
      
      alert(errorMessage);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 py-12 px-4">
      <div className="max-w-4xl mx-auto bg-white rounded-2xl shadow-2xl overflow-hidden">
        <div className="bg-gradient-to-r from-green-600 to-emerald-600 p-8 text-white">
          <h1 className="text-4xl font-bold text-center mb-2">അൽ ഖിദ്മ ഇഹ് വാൻ രെജിസ്റ്ററേഷൻ</h1>
          <p className="text-center text-green-50">ചെമ്മലിൽ മഹല്ല് അൽ ഖിദ്മ ഇഹ് വാൻ രെജിസ്റ്ററേഷൻ</p>
        </div>
        <div className="p-8">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Name *</label>
                <input
                  {...register('name')}
                  type="text"
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none transition-all"
                  placeholder="Enter your name"
                />
                {errors.name && <p className="text-red-500 text-sm mt-1">{errors.name.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">House Name *</label>
                <input
                  {...register('houseName')}
                  type="text"
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none transition-all"
                  placeholder="Enter house name"
                />
                {errors.houseName && <p className="text-red-500 text-sm mt-1">{errors.houseName.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Father Name *</label>
                <input
                  {...register('fatherName')}
                  type="text"
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none transition-all"
                  placeholder="Enter father's name"
                />
                {errors.fatherName && <p className="text-red-500 text-sm mt-1">{errors.fatherName.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Age *</label>
                <input
                  {...register('age')}
                  type="number"
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none transition-all"
                  placeholder="Enter your age"
                />
                {errors.age && <p className="text-red-500 text-sm mt-1">{errors.age.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">WhatsApp Number *</label>
                <input
                  {...register('whatsappNumber')}
                  type="tel"
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none transition-all"
                  placeholder="Enter WhatsApp number"
                />
                {errors.whatsappNumber && <p className="text-red-500 text-sm mt-1">{errors.whatsappNumber.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Phone Number *</label>
                <input
                  {...register('phoneNumber')}
                  type="tel"
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none transition-all"
                  placeholder="Enter phone number"
                />
                {errors.phoneNumber && <p className="text-red-500 text-sm mt-1">{errors.phoneNumber.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Area Code *</label>
                <input
                  {...register('areaCode')}
                  type="text"
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none transition-all"
                  placeholder="Enter area code"
                />
                {errors.areaCode && <p className="text-red-500 text-sm mt-1">{errors.areaCode.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Job *</label>
                <input
                  {...register('job')}
                  type="text"
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none transition-all"
                  placeholder="Enter your job"
                />
                {errors.job && <p className="text-red-500 text-sm mt-1">{errors.job.message}</p>}
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Address *</label>
              <textarea
                {...register('address')}
                rows={4}
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none transition-all resize-none"
                placeholder="Enter your complete address"
              />
              {errors.address && <p className="text-red-500 text-sm mt-1">{errors.address.message}</p>}
            </div>

            <div className="bg-green-50 p-6 rounded-lg border-2 border-green-200">
              <label className="block text-sm font-semibold text-gray-700 mb-2">Photo *</label>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none bg-white transition-all file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-green-600 file:text-white file:cursor-pointer hover:file:bg-green-700"
              />
              {errors.photo && <p className="text-red-500 text-sm mt-1">{errors.photo.message}</p>}
              
              {croppedImage && croppedPreview && (
                <div className="mt-3 p-4 bg-white rounded-lg border-2 border-green-300 flex items-center gap-4">
                  <img src={croppedPreview} alt="Cropped preview" className="w-20 h-20 rounded-lg object-cover border-2 border-green-500" />
                  <div className="flex-1">
                    <p className="text-sm text-green-700 font-semibold">✓ Photo cropped and ready</p>
                    <button
                      type="button"
                      onClick={() => setShowCropModal(true)}
                      className="text-sm text-green-600 hover:text-green-800 hover:underline mt-1 font-medium"
                    >
                      Edit crop
                    </button>
                  </div>
                </div>
              )}

              {uploading && (
                <div className="mt-3">
                  <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
                    <div
                      className="bg-gradient-to-r from-green-500 to-emerald-600 h-3 rounded-full transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    ></div>
                  </div>
                  <p className="text-sm text-gray-600 font-medium mt-1">{Math.round(progress)}% uploaded</p>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={uploading}
              className="w-full py-4 px-6 bg-gradient-to-r from-green-600 to-emerald-600 text-white text-lg font-semibold rounded-lg hover:from-green-700 hover:to-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all transform hover:scale-[1.02] shadow-lg hover:shadow-xl"
            >
              {uploading ? (
                <span className="flex items-center justify-center">
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Uploading...
                </span>
              ) : (
                'Submit Registration'
              )}
            </button>
          </form>
        </div>
      </div>

      {/* Crop Modal */}
      {showCropModal && imagePreview && (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-4xl w-full max-h-[95vh] overflow-auto">
            <h2 className="text-3xl font-bold mb-3 text-gray-800 text-center">Crop Your Photo</h2>
            <p className="text-center text-gray-600 mb-6">Click and drag to position • Use zoom slider to adjust size</p>
            
            <div 
              ref={containerRef}
              className="relative w-full mb-6 bg-gray-100 rounded-xl overflow-hidden"
              style={{ height: '500px' }}
            >
              <div
                className="absolute inset-0 flex items-center justify-center"
                style={{
                  transform: `scale(${zoom})`,
                  transition: isDragging ? 'none' : 'transform 0.2s ease-out',
                }}
              >
                <img
                  ref={imageRef}
                  src={imagePreview}
                  alt="Preview"
                  className="max-w-full max-h-full object-contain pointer-events-none select-none"
                  draggable={false}
                />
              </div>

              {/* Crop overlay */}
              <div
                className="absolute border-4 border-green-500 rounded-lg shadow-2xl cursor-move transition-shadow hover:shadow-green-500/50"
                style={{
                  width: '300px',
                  height: '300px',
                  left: `calc(${cropPosition.x}% - 150px)`,
                  top: `calc(${cropPosition.y}% - 150px)`,
                  pointerEvents: 'auto',
                }}
                onMouseDown={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                  const container = containerRef.current;
                  if (!container) return;

                  const containerRect = container.getBoundingClientRect();
                  
                  const handleMouseMove = (moveEvent: MouseEvent) => {
                    const x = ((moveEvent.clientX - containerRect.left) / containerRect.width) * 100;
                    const y = ((moveEvent.clientY - containerRect.top) / containerRect.height) * 100;
                    
                    // Clamp values between 15% and 85% to keep crop box visible
                    const clampedX = Math.max(15, Math.min(85, x));
                    const clampedY = Math.max(15, Math.min(85, y));
                    
                    setCropPosition({ x: clampedX, y: clampedY });
                  };
                  
                  const handleMouseUp = () => {
                    setIsDragging(false);
                    document.removeEventListener('mousemove', handleMouseMove);
                    document.removeEventListener('mouseup', handleMouseUp);
                  };
                  
                  document.addEventListener('mousemove', handleMouseMove);
                  document.addEventListener('mouseup', handleMouseUp);
                }}
              >
                {/* Corner indicators */}
                <div className="absolute -top-2 -left-2 w-4 h-4 bg-green-500 rounded-full border-2 border-white"></div>
                <div className="absolute -top-2 -right-2 w-4 h-4 bg-green-500 rounded-full border-2 border-white"></div>
                <div className="absolute -bottom-2 -left-2 w-4 h-4 bg-green-500 rounded-full border-2 border-white"></div>
                <div className="absolute -bottom-2 -right-2 w-4 h-4 bg-green-500 rounded-full border-2 border-white"></div>
                
                {/* Center crosshair */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="text-green-500 opacity-50">
                    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <line x1="20" y1="0" x2="20" y2="40" stroke="currentColor" strokeWidth="2"/>
                      <line x1="0" y1="20" x2="40" y2="20" stroke="currentColor" strokeWidth="2"/>
                    </svg>
                  </div>
                </div>

                {/* Semi-transparent overlay inside */}
                <div className="absolute inset-0 bg-green-500 bg-opacity-10 pointer-events-none"></div>
              </div>

              {/* Dark overlay outside crop area */}
              <div className="absolute inset-0 pointer-events-none" style={{
                background: `
                  linear-gradient(to right, 
                    rgba(0,0,0,0.5) 0%, 
                    rgba(0,0,0,0.5) calc(${cropPosition.x}% - 150px), 
                    transparent calc(${cropPosition.x}% - 150px), 
                    transparent calc(${cropPosition.x}% + 150px), 
                    rgba(0,0,0,0.5) calc(${cropPosition.x}% + 150px), 
                    rgba(0,0,0,0.5) 100%
                  ),
                  linear-gradient(to bottom, 
                    rgba(0,0,0,0.5) 0%, 
                    rgba(0,0,0,0.5) calc(${cropPosition.y}% - 150px), 
                    transparent calc(${cropPosition.y}% - 150px), 
                    transparent calc(${cropPosition.y}% + 150px), 
                    rgba(0,0,0,0.5) calc(${cropPosition.y}% + 150px), 
                    rgba(0,0,0,0.5) 100%
                  )
                `
              }}></div>
            </div>

            <div className="mb-6 bg-gradient-to-r from-green-50 to-emerald-50 p-6 rounded-xl border-2 border-green-200">
              <div className="flex items-center gap-4 mb-3">
                <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" />
                </svg>
                <label className="text-base font-semibold text-gray-700 flex-1">
                  Zoom: <span className="text-green-600">{Math.round(zoom * 100)}%</span>
                </label>
              </div>
              <input
                type="range"
                min="0.5"
                max="2"
                step="0.1"
                value={zoom}
                onChange={(e) => setZoom(parseFloat(e.target.value))}
                className="w-full h-3 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-green-600"
              />
              <div className="flex justify-between text-xs text-gray-500 mt-2 px-1">
                <span>50%</span>
                <span>100%</span>
                <span>200%</span>
              </div>
            </div>

            <canvas ref={canvasRef} className="hidden" />

            <div className="flex gap-4">
              <button
                onClick={handleCrop}
                className="flex-1 py-3 px-6 bg-gradient-to-r from-green-600 to-emerald-600 text-white font-semibold rounded-lg hover:from-green-700 hover:to-emerald-700 transition-all transform hover:scale-105 shadow-lg"
              >
                ✓ Crop & Apply
              </button>
              <button
                onClick={() => setShowCropModal(false)}
                className="flex-1 py-3 px-6 bg-gray-200 text-gray-700 font-semibold rounded-lg hover:bg-gray-300 transition-all"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}