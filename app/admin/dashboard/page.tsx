'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase, signOut, fetchData, listFiles, getDownloadUrl } from '../../../lib/supabase';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';

interface Participant {
  id: string;
  name: string;
  houseName: string;
  fatherName: string;
  whatsappNumber: string;
  phoneNumber: string;
  areaCode: string;
  address: string;
  job: string;
  age: number;
  photoUrl: string;
  submittedAt: any;
}

export default function AdminDashboard() {
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const checkUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push('/admin');
      } else {
        fetchParticipants();
      }
    };

    checkUser();
  }, [router]);

  const fetchParticipants = async () => {
    try {
      const data: any[] = await fetchData('participants', 'submitted_at', false);
      const participantsData: Participant[] = data.map((item: any) => ({
        id: item.id,
        name: item.name,
        houseName: item.house_name,
        fatherName: item.father_name,
        whatsappNumber: item.whatsapp_number,
        phoneNumber: item.phone_number,
        areaCode: item.area_code,
        address: item.address,
        job: item.job,
        age: item.age,
        photoUrl: item.photo_url,
        submittedAt: item.submitted_at,
      }));
      setParticipants(participantsData);
    } catch (error) {
      console.error('Error fetching participants:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut();
      router.push('/admin');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const exportToExcel = () => {
    setExporting(true);
    try {
      const exportData = participants.map((p) => ({
        Name: p.name,
        'House Name': p.houseName,
        'Father Name': p.fatherName,
        'WhatsApp Number': p.whatsappNumber,
        'Phone Number': p.phoneNumber,
        'Area Code': p.areaCode,
        Address: p.address,
        Job: p.job,
        Age: p.age,
        'Photo URL': p.photoUrl,
        'Submitted At': p.submittedAt ? new Date(p.submittedAt).toLocaleString() : 'N/A',
      }));

      const worksheet = XLSX.utils.json_to_sheet(exportData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Participants');
      
      // Auto-size columns
      const maxWidth = exportData.reduce((w, r) => Math.max(w, r.Name?.length || 0), 10);
      worksheet['!cols'] = [{ wch: maxWidth }];

      XLSX.writeFile(workbook, `registrations_${new Date().toISOString().split('T')[0]}.xlsx`);
    } catch (error) {
      console.error('Export error:', error);
      alert('Failed to export data');
    } finally {
      setExporting(false);
    }
  };

  const downloadAllImages = async () => {
    setDownloading(true);
    try {
      const zip = new JSZip();
      const files = await listFiles('photos');

      // Download all images
      const downloadPromises = files.map(async (file) => {
        const url = await getDownloadUrl('photos', file.name);
        const response = await fetch(url);
        const blob = await response.blob();
        zip.file(file.name, blob);
      });

      await Promise.all(downloadPromises);

      // Generate and download ZIP
      const content = await zip.generateAsync({ type: 'blob' });
      saveAs(content, `participant_photos_${new Date().toISOString().split('T')[0]}.zip`);
    } catch (error) {
      console.error('Download error:', error);
      alert('Failed to download images');
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600 font-semibold">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Admin Dashboard</h1>
              <p className="text-gray-600 mt-1">Manage registration submissions</p>
            </div>
            <button
              onClick={handleLogout}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-all font-semibold"
            >
              Logout
            </button>
          </div>
        </div>
      </div>

      {/* Stats and Actions */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-gradient-to-r from-blue-500 to-blue-600 rounded-xl shadow-lg p-6 text-white">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-blue-100 text-sm font-semibold">Total Registrations</p>
                <p className="text-4xl font-bold mt-2">{participants.length}</p>
              </div>
              <svg className="w-12 h-12 text-blue-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            </div>
          </div>

          <button
            onClick={exportToExcel}
            disabled={exporting || participants.length === 0}
            className="bg-gradient-to-r from-green-500 to-green-600 rounded-xl shadow-lg p-6 text-white hover:from-green-600 hover:to-green-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <div className="flex items-center justify-between">
              <div className="text-left">
                <p className="text-green-100 text-sm font-semibold">Export to Excel</p>
                <p className="text-2xl font-bold mt-2">{exporting ? 'Exporting...' : 'Download XLSX'}</p>
              </div>
              <svg className="w-12 h-12 text-green-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
          </button>

          <button
            onClick={downloadAllImages}
            disabled={downloading || participants.length === 0}
            className="bg-gradient-to-r from-purple-500 to-purple-600 rounded-xl shadow-lg p-6 text-white hover:from-purple-600 hover:to-purple-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <div className="flex items-center justify-between">
              <div className="text-left">
                <p className="text-purple-100 text-sm font-semibold">Download All Images</p>
                <p className="text-2xl font-bold mt-2">{downloading ? 'Downloading...' : 'Get ZIP File'}</p>
              </div>
              <svg className="w-12 h-12 text-purple-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
            </div>
          </button>
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">#</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Photo</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">House Name</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Father Name</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">WhatsApp</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Phone</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Area Code</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Job</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Age</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Submitted</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {participants.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="px-6 py-12 text-center text-gray-500">
                      No registrations found
                    </td>
                  </tr>
                ) : (
                  participants.map((participant, index) => (
                    <tr key={participant.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{index + 1}</td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <img
                          src={participant.photoUrl}
                          alt={participant.name}
                          className="h-12 w-12 rounded-full object-cover border-2 border-gray-200"
                        />
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{participant.name}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{participant.houseName}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{participant.fatherName}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{participant.whatsappNumber}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{participant.phoneNumber}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{participant.areaCode}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{participant.job}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{participant.age}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {participant.submittedAt ? new Date(participant.submittedAt).toLocaleDateString() : 'N/A'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
