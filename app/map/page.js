'use client';

import { useState, useEffect, Suspense, useCallback } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
const ReportForm = dynamic(() => import('../components/ReportForm'), {
  ssr: false,
  loading: () => (
    <div className="text-gray-600">Loading form...</div>
  ),
});

const ReportModal = dynamic(() => import('../components/ReportModal'), {
  ssr: false,
  loading: () => null,
});

const Map = dynamic(() => import('../components/Map'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-full bg-gray-200">
      <p className="text-gray-600 text-lg">📍 Loading map...</p>
    </div>
  ),
});

export default function MapPage() {
  const [reports, setReports] = useState(() => []);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [selectedReportForModal, setSelectedReportForModal] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [sortBy, setSortBy] = useState('newest');

  // Safe wrapper for setReports to ensure it's always an array
  const setSafeReports = (value) => {
    if (Array.isArray(value)) {
      setReports(value);
    } else {
      setReports([]);
    }
  };

  // Format relative time for display
  const getRelativeTime = (timestamp) => {
    if (!timestamp) return 'unknown';
    const date = new Date(timestamp);
    const now = new Date();
    const seconds = Math.floor((now - date) / 1000);

    if (seconds < 60) return 'just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    
    return date.toLocaleDateString();
  };

  // Optimize: Use useCallback to prevent function recreation
  const fetchReports = useCallback(async () => {
    const defaultReports = [];
    
    try {
      setLoading(true);
      const sortParam = sortBy || 'newest';
      const response = await fetch(`/api/reports?minimal=true&sort=${sortParam}&limit=50`);
      
      if (!response.ok) {
        setLoading(false);
        setSafeReports(defaultReports);
        return;
      }
      
      let data = {};
      try {
        const text = await response.text();
        data = text ? JSON.parse(text) : {};
      } catch (err) {
        console.warn('Non-JSON response', err);
        data = {};
      }
      
      // BULLETPROOF extraction with multiple fallbacks
      let reports = defaultReports;
      
      if (data?.data?.reports && Array.isArray(data.data.reports)) {
        reports = data.data.reports;
      } else if (data?.reports && Array.isArray(data.reports)) {
        reports = data.reports;
      } else if (Array.isArray(data?.data)) {
        reports = data.data;
      } else if (Array.isArray(data)) {
        reports = data;
      } else {
        reports = defaultReports;
      }
      
      // FINAL GUARANTEE: reports is always an array
      if (!Array.isArray(reports)) {
        reports = defaultReports;
      }
      
      setSafeReports(reports);
    } catch (error) {
      console.error('Error fetching reports:', error);
      setSafeReports(defaultReports);
    } finally {
      setLoading(false);
    }
  }, [sortBy]);

  // Fetch reports on mount
  useEffect(() => {
    fetchReports();
    // Fetch reports periodically (every 10 seconds for faster updates)
    const interval = setInterval(fetchReports, 10000); // 10 seconds
    return () => clearInterval(interval);
  }, [fetchReports]);

  const handleReportAdded = useCallback(() => {
    setShowForm(false);
    setSelectedLocation(null);
    fetchReports();
  }, [fetchReports]);

  const handleLocationSelect = useCallback((location) => {
    setSelectedLocation(location);
  }, []);

  const handleReportSelect = useCallback((report) => {
    setSelectedReportForModal(report);
    setIsModalOpen(true);
  }, []);

  return (
    <main className="h-screen flex flex-col">
      {/* Header */}
      <header className="bg-gradient-to-r from-blue-600 to-blue-800 text-white p-4 shadow-lg">
        <div className="max-w-7xl mx-auto">
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-2">
              <span className="text-2xl">🛣️</span>
              <div>
                <h1 className="text-3xl font-bold">RoadWatch</h1>
                <p className="text-blue-100 text-sm">Community Pothole Reporting System</p>
              </div>
            </div>
            <div className="flex space-x-3">
              <Link
                href="/"
                className="bg-blue-500 hover:bg-blue-600 px-4 py-2 rounded-lg font-semibold transition text-sm"
              >
                Home
              </Link>
              <button
                onClick={() => setShowForm(!showForm)}
                className="bg-green-500 hover:bg-green-600 px-6 py-2 rounded-lg font-semibold transition"
              >
                {showForm ? '✕ Close' : '+ Report Pothole'}
              </button>
              <Link
                href="/admin"
                className="bg-gray-700 hover:bg-gray-800 px-4 py-2 rounded-lg font-semibold transition text-sm"
              >
                Admin
              </Link>
            </div>
          </div>
        </div>
      </header>

      <div className="flex-1 flex gap-4 p-4 overflow-hidden h-screen">
        {/* Map Section */}
        <div className="flex-1 rounded-lg shadow-lg overflow-hidden border border-gray-200 flex flex-col h-full">
          <Suspense
            fallback={
              <div className="flex items-center justify-center h-full bg-gray-200">
                <p className="text-gray-600 text-lg">📍 Loading map...</p>
              </div>
            }
          >
            <Map
              selectedLocation={selectedLocation}
              reports={Array.isArray(reports) ? reports : []}
              onLocationSelect={handleLocationSelect}
              onReportSelect={handleReportSelect}
            />
          </Suspense>
        </div>

        {/* Sidebar - Form or Reports */}
        <aside className="w-96 rounded-lg shadow-lg overflow-hidden border border-gray-200 bg-white flex flex-col">
          {showForm ? (
            // Report Form Section
            <div className="p-6 overflow-y-auto flex-1">
              <h2 className="text-lg font-bold mb-4 text-gray-800">📝 Report a Pothole</h2>
              <ReportForm onReportAdded={handleReportAdded} initialLocation={selectedLocation} />
            </div>
          ) : (
            // Recent Reports Section
            <div className="p-6 overflow-y-auto flex-1 flex flex-col">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-bold text-gray-800">📋 Recent Reports</h2>
                <button
                  onClick={() => fetchReports()}
                  disabled={loading}
                  className="bg-blue-500 hover:bg-blue-600 disabled:opacity-50 text-white px-3 py-1 rounded text-xs font-semibold"
                >
                  {loading ? '⟳' : '⟳'}
                </button>
              </div>

              {/* Sort Options */}
              <div className="mb-4 flex gap-2 flex-wrap">
                {[
                  { value: 'newest', label: '🆕 Newest' },
                  { value: 'oldest', label: '📅 Oldest' },
                  { value: 'severity', label: '⚠️ Severity' },
                ].map((option) => (
                  <button
                    key={option.value}
                    onClick={() => setSortBy(option.value)}
                    className={`text-xs px-3 py-1 rounded font-semibold transition ${
                      sortBy === option.value
                        ? 'bg-blue-500 text-white'
                        : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>

              <p className="text-xs text-gray-500 mb-4">Total: {Array.isArray(reports) ? reports.length : 0} reports</p>

              {!Array.isArray(reports) || reports.length === 0 ? (
                <p className="text-gray-600 text-center py-8">
                  No reports yet. Be the first to report!
                </p>
              ) : (
                <div className="space-y-3">
                  {(Array.isArray(reports) ? reports.slice(0, 15) : []).map((report) => (
                    <div
                      key={report._id}
                      onClick={() => handleReportSelect(report)}
                      className="bg-gray-50 p-3 rounded-lg border border-gray-200 hover:shadow-md hover:bg-blue-50 transition cursor-pointer"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <p className="font-semibold text-sm text-gray-800">
                          {report.severity === 'low' && '🟡 LOW'}
                          {report.severity === 'medium' && '🟠 MEDIUM'}
                          {report.severity === 'high' && '🔴 HIGH'}
                        </p>
                        <span
                          className={`text-xs px-2 py-1 rounded font-semibold ${
                            report.status === 'resolved'
                              ? 'bg-green-100 text-green-700'
                              : report.status === 'in-progress'
                                ? 'bg-yellow-100 text-yellow-700'
                                : 'bg-blue-100 text-blue-700'
                          }`}
                        >
                          {(report.status || 'open').toUpperCase()}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 mb-2 line-clamp-2">
                        {report.description}
                      </p>
                      <p className="text-xs text-gray-500 mb-1">
                        📍 {report.latitude?.toFixed(4)}, {report.longitude?.toFixed(4)}
                      </p>
                      {report.images && report.images > 0 && (
                        <p className="text-xs text-purple-600 font-semibold mb-1">
                          📸 {report.images} image(s)
                        </p>
                      )}
                      <p className="text-xs text-gray-400 font-medium">
                        ⏱️ {getRelativeTime(report.createdAt)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </aside>

        {/* Report Modal */}
        <ReportModal
          report={selectedReportForModal}
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedReportForModal(null);
          }}
          onStatusChange={(reportId, newStatus) => {
            if (Array.isArray(reports)) {
              setSafeReports(reports.map((r) => (r._id === reportId ? { ...r, status: newStatus } : r)));
            }
          }}
        />
      </div>
    </main>
  );
}
