'use client';

import { useSession } from 'next-auth/react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useState, Suspense } from 'react';
import dynamic from 'next/dynamic';
import axios from 'axios';
import Link from 'next/link';
import Navbar from '@/app/components/Navbar';

const Map = dynamic(() => import('../components/Map'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-96 bg-gray-200">
      <p className="text-gray-600">📍 Loading map...</p>
    </div>
  ),
});

export default function DashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [userReports, setUserReports] = useState([]);
  const [_allReports, setAllReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('list'); // 'list' or 'map'
  const [selectedReport, setSelectedReport] = useState(null);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login');
    }
  }, [status, router]);

  useEffect(() => {
    async function loadReports() {
      if (!session?.user?.id) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const response = await axios.get('/api/reports');
        const fetchedReports = (response?.data?.data) || [];
        const myReports = Array.isArray(fetchedReports)
          ? fetchedReports.filter((report) => report.userId === session?.user?.id)
          : [];
        setUserReports(myReports);
        setAllReports(Array.isArray(fetchedReports) ? fetchedReports : []);
      } catch (error) {
        console.error('Error fetching reports:', error);
        setUserReports([]);
      } finally {
        setLoading(false);
      }
    }

    loadReports();
  }, [session?.user?.id]);

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="text-gray-600 mt-4">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return null;
  }

  const getStatusColor = (status) => {
    switch (status) {
      case 'open':
        return 'bg-yellow-100 text-yellow-800';
      case 'in-progress':
        return 'bg-blue-100 text-blue-800';
      case 'resolved':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'low':
        return 'bg-yellow-100 text-yellow-800';
      case 'medium':
        return 'bg-orange-100 text-orange-800';
      case 'high':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header with View Toggle */}
        <div className="mb-8 flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">My Reports Dashboard</h1>
            <p className="text-gray-600">
              You have submitted {userReports.length} pothole report
              {userReports.length !== 1 ? 's' : ''}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setViewMode('list')}
              className={`btn text-sm ${
                viewMode === 'list' ? 'bg-blue-600 text-white' : 'bg-white text-gray-800 border border-gray-300 hover:bg-gray-50'
              }`}
            >
              📋 List View
            </button>
            <button
              onClick={() => setViewMode('map')}
              className={`btn text-sm ${
                viewMode === 'map' ? 'bg-blue-600 text-white' : 'bg-white text-gray-800 border border-gray-300 hover:bg-gray-50'
              }`}
            >
              🗺️ Map View
            </button>
            <Link href="/map" className="btn btn-primary">
              + Report
            </Link>
          </div>
        </div>

        {/* Map View */}
        {viewMode === 'map' && (
          <div className="mb-8 bg-white rounded-lg shadow-lg overflow-hidden border border-gray-200 h-96">
            <Suspense
              fallback={
                <div className="flex items-center justify-center h-full">
                  <p className="text-gray-600">📍 Loading map...</p>
                </div>
              }
            >
              <Map
                reports={userReports}
                showUserLocation={true}
                onReportSelect={setSelectedReport}
              />
            </Suspense>
          </div>
        )}

        {/* List View */}
        {viewMode === 'list' &&
          (userReports.length === 0 ? (
            <div className="bg-white rounded-lg shadow p-8 text-center">
              <p className="text-gray-600 text-lg mb-4">You haven&apos;t submitted any reports yet.</p>
              <Link
                href="/map"
                className="inline-block bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg transition"
              >
                Report a Pothole
              </Link>
            </div>
          ) : (
            <div className="grid gap-6">
              {userReports.map((report) => (
                <div
                  key={report._id}
                  className="card p-6 cursor-pointer hover:shadow-md transition hover:-translate-y-0.5 transform"
                  onClick={() => setSelectedReport(report)}
                >
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex-1">
                      <h3 className="text-lg font-bold text-gray-900">{report.description}</h3>
                      <p className="text-gray-600 text-sm mt-1">
                        📍 Lat: {report.latitude.toFixed(4)}, Lng: {report.longitude.toFixed(4)}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <span
                        className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(
                          report.status
                        )}`}
                      >
                        {report.status}
                      </span>
                      <span
                        className={`px-3 py-1 rounded-full text-sm font-medium ${getSeverityColor(
                          report.severity
                        )}`}
                      >
                        {report.severity}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-4 text-gray-600 text-sm">
                    <span>👁️ {report.views} views</span>
                    <span>👍 {report.votes} votes</span>
                    {report.images && report.images.length > 0 && (
                      <span>📸 {report.images.length} image(s)</span>
                    )}
                    <span>
                      📅{' '}
                      {new Date(report.createdAt).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ))}

        {/* Selected Report Detail Modal */}
        {selectedReport && viewMode === 'list' && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-96 overflow-y-auto">
                <div className="p-6 border-b border-gray-200 flex justify-between items-start">
                <h2 className="text-2xl font-bold text-gray-900">{selectedReport.description}</h2>
                <button onClick={() => setSelectedReport(null)} className="text-2xl text-gray-600 hover:text-gray-800">✕</button>
              </div>
              <div className="p-6 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-gray-600">Status</p>
                    <p
                      className={`mt-1 px-3 py-1 rounded-full text-sm font-medium inline-block ${getStatusColor(selectedReport.status)}`}
                    >
                      {selectedReport.status}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Severity</p>
                    <p
                      className={`mt-1 px-3 py-1 rounded-full text-sm font-medium inline-block ${getSeverityColor(selectedReport.severity)}`}
                    >
                      {selectedReport.severity}
                    </p>
                  </div>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Location</p>
                  <p className="mt-1 text-gray-900">
                    📍 {selectedReport.latitude.toFixed(6)}, {selectedReport.longitude.toFixed(6)}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Details</p>
                  <p className="mt-1 text-gray-900">
                    👁️ {selectedReport.views} views • 👍 {selectedReport.votes} votes
                  </p>
                </div>
                      {selectedReport.images && selectedReport.images.length > 0 && (
                  <div>
                    <p className="text-sm text-gray-600 mb-2">
                      📸 Images ({selectedReport.images.length})
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {selectedReport.images.map((img, idx) => (
                        <div key={idx} className="w-20 h-20 relative rounded overflow-hidden">
                          <Image
                            src={img.url || img}
                            alt={`Report ${idx + 1}`}
                            fill
                            sizes="80px"
                            className="object-cover"
                            unoptimized
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
