'use client';

import { useState, useEffect, Suspense, useCallback } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { getAddressFromCoordinates } from '@/lib/geocoding';
import Navbar from '@/app/components/Navbar';

const Map = dynamic(() => import('../components/Map'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-96 bg-gray-200">
      <p className="text-gray-600">📍 Loading map...</p>
    </div>
  ),
});

export default function AdminDashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [authLoading, setAuthLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [selectedReport, setSelectedReport] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(null);
  const [editingDescription, setEditingDescription] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [updateError, setUpdateError] = useState('');
  const [updateSuccess, setUpdateSuccess] = useState('');
  const [addressCache, setAddressCache] = useState({});
  const [viewMode, setViewMode] = useState('list'); // 'list' or 'map'

  useEffect(() => {
    // Check authentication and authorization
    if (status === 'loading') {
      return;
    }

    if (status === 'unauthenticated') {
      router.push('/login');
      return;
    }

    if (session?.user?.role !== 'admin') {
      router.push('/');
      return;
    }

    setAuthLoading(false);
    fetchReports();
    // Auto-refresh reports every 10 seconds for faster updates
    const interval = setInterval(fetchReports, 10000);
    return () => clearInterval(interval);
  }, [status, session, router]);

  const manualRefresh = async () => {
    setLoading(true);
    await fetchReports();
  };

  // Fetch address for a specific report
  const getAddressForReport = useCallback(async (report) => {
    const key = `${report.latitude},${report.longitude}`;

    if (addressCache[key]) {
      return addressCache[key];
    }

    try {
      const result = await getAddressFromCoordinates(report.latitude, report.longitude);
      setAddressCache((prev) => ({
        ...prev,
        [key]: result.address,
      }));
      return result.address;
    } catch (error) {
      console.error('Error fetching address:', error);
      return 'Address unavailable';
    }
  }, [addressCache]);

  // Fetch address when a report is selected
  useEffect(() => {
    if (selectedReport) {
      getAddressForReport(selectedReport);
    }
  }, [selectedReport, getAddressForReport]);

  const fetchReports = async () => {
    try {
      setLoading(true);
      setUpdateError('');
      const response = await fetch('/api/reports');
      
      if (!response.ok) {
        setUpdateError(`Server error: ${response.status}`);
        setLoading(false);
        return;
      }
      
      let data = null;
      try {
        const text = await response.text();
        data = text ? JSON.parse(text) : null;
      } catch (err) {
        if (process.env.NODE_ENV === 'development') console.warn('Non-JSON or empty response from /api/reports', err);
        data = null;
      }
      
      // Handle the response structure: { success: true, data: { reports: [...] }, message: '...' }
      if (data && data.success && data.data && Array.isArray(data.data.reports)) {
        setReports(data.data.reports);
      } else if (data && Array.isArray(data)) {
        // Fallback if response is directly an array
        setReports(data);
      } else {
        console.error('Unexpected API response format:', data);
        setUpdateError('Failed to fetch reports - invalid response format');
        setReports([]); // Set empty array as fallback
      }
    } catch (error) {
      if (process.env.NODE_ENV === 'development') console.error('Error fetching reports:', error);
      setUpdateError(`Failed to fetch reports: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const deleteReport = async (id) => {
    try {
      setUpdateError('');
      setUpdateSuccess('');
      const response = await fetch(`/api/reports/${id}`, {
        method: 'DELETE',
      });
      if (response.ok) {
        let result = null;
        try {
          const text = await response.text();
          result = text ? JSON.parse(text) : null;
        } catch (err) {
          console.warn('Non-JSON response from delete', err);
          result = null;
        }
        if (Array.isArray(reports)) {
          setReports(reports.filter((r) => r._id !== id));
        }
        setShowDeleteConfirm(null);
        setSelectedReport(null);
        setUpdateSuccess('Report deleted successfully');
        setTimeout(() => setUpdateSuccess(''), 3000);
      } else {
        const errorData = await response.json().catch(() => ({}));
        setUpdateError(errorData?.message || 'Failed to delete report');
      }
    } catch (error) {
      console.error('Error deleting report:', error);
      setUpdateError('Error deleting report: ' + error.message);
    }
  };

  const updateReportStatus = async (id, severity) => {
    try {
      setUpdateError('');
      setUpdateSuccess('');
      const response = await fetch(`/api/reports/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ severity }),
      });
      if (response.ok) {
        let result = null;
        try {
          const text = await response.text();
          result = text ? JSON.parse(text) : null;
        } catch (err) {
          console.warn('Non-JSON or empty response from update severity', err);
          result = null;
        }
        const updatedReport = result ? result.data : null;
        if (updatedReport && Array.isArray(reports)) {
          setReports(reports.map((r) => (r._id === id ? updatedReport : r)));
          setSelectedReport(updatedReport);
        }
        setUpdateSuccess('Severity updated successfully');
        setTimeout(() => setUpdateSuccess(''), 3000);
      } else {
        const errorData = await response.json().catch(() => ({}));
        setUpdateError(errorData?.message || 'Failed to update severity');
      }
    } catch (error) {
      console.error('Error updating report:', error);
      setUpdateError('Error updating report: ' + error.message);
    }
  };

  const updateReportResolutionStatus = async (id, newStatus) => {
    try {
      setUpdateError('');
      setUpdateSuccess('');

      const updateData = { status: newStatus };

      // Set resolvedAt when marking as resolved
      if (newStatus === 'resolved') {
        updateData.resolvedAt = new Date();
      } else if (newStatus === 'open') {
        updateData.resolvedAt = null;
      }

      const response = await fetch(`/api/reports/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData),
      });

      if (response.ok) {
        let result = null;
        try {
          const text = await response.text();
          result = text ? JSON.parse(text) : null;
        } catch (err) {
          console.warn('Non-JSON or empty response from update status', err);
          result = null;
        }
        const updatedReport = result ? result.data : null;
        if (updatedReport && Array.isArray(reports)) {
          setReports(reports.map((r) => (r._id === id ? updatedReport : r)));
          setSelectedReport(updatedReport);
        }
        setUpdateSuccess(`Status changed to ${newStatus.replace('-', ' ').toUpperCase()}`);
        setTimeout(() => setUpdateSuccess(''), 3000);
      } else {
        const errorData = await response.json().catch(() => ({}));
        setUpdateError(errorData?.message || 'Failed to update status');
      }
    } catch (error) {
      console.error('Error updating status:', error);
      setUpdateError('Error updating status: ' + error.message);
    }
  };

  const updateReportDescription = async (id, newDescription) => {
    try {
      setUpdateError('');
      setUpdateSuccess('');

      if (!newDescription.trim()) {
        setUpdateError('Description cannot be empty');
        return;
      }

      const response = await fetch(`/api/reports/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: newDescription }),
      });
      if (response.ok) {
        let result = null;
        try {
          const text = await response.text();
          result = text ? JSON.parse(text) : null;
        } catch (err) {
          console.warn('Non-JSON or empty response from update description', err);
          result = null;
        }
        const updatedReport = result ? result.data : null;
        if (updatedReport && Array.isArray(reports)) {
          setReports(reports.map((r) => (r._id === id ? updatedReport : r)));
          setSelectedReport(updatedReport);
        }
        setEditingId(null);
        setEditingDescription(null);
        setUpdateSuccess('Description updated successfully');
        setTimeout(() => setUpdateSuccess(''), 3000);
      } else {
        const errorData = await response.json().catch(() => ({}));
        setUpdateError(errorData?.message || 'Failed to update description');
      }
    } catch (error) {
      console.error('Error updating description:', error);
      setUpdateError('Error updating description: ' + error.message);
    }
  };

  // Filter reports
  let filteredReports = reports;
  if (filter !== 'all') {
    filteredReports = reports.filter((r) => r.severity === filter);
  }

  // Sort reports
  if (sortBy === 'newest') {
    filteredReports = [...filteredReports].sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );
  } else if (sortBy === 'oldest') {
    filteredReports = [...filteredReports].sort(
      (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
    );
  } else if (sortBy === 'severity') {
    const severityOrder = { high: 0, medium: 1, low: 2 };
    filteredReports = [...filteredReports].sort(
      (a, b) => severityOrder[a.severity] - severityOrder[b.severity]
    );
  }

  const stats = {
    total: reports.length,
    high: reports.filter((r) => r.severity === 'high').length,
    medium: reports.filter((r) => r.severity === 'medium').length,
    low: reports.filter((r) => r.severity === 'low').length,
  };

  // Show auth loading state
  if (authLoading || status === 'loading') {
    return (
      <div className="min-h-screen bg-gray-100">
        <Navbar />
        <div className="flex items-center justify-center h-96">
          <div className="text-center">
            <p className="text-gray-600 text-lg">Loading admin dashboard...</p>
          </div>
        </div>
      </div>
    );
  }

  // Protect admin route
  if (!session || session?.user?.role !== 'admin') {
    return null; // Router will redirect
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <Navbar />
      {/* Top banner (moved from header to avoid duplicate global header) */}
      <div className="bg-gradient-to-r from-purple-600 to-purple-800 text-white p-6 shadow-lg">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="flex items-center space-x-3">
            <span className="text-3xl">📊</span>
            <div>
              <h1 className="text-3xl font-bold">Admin Dashboard</h1>
              <p className="text-purple-100">Manage pothole reports</p>
            </div>
          </div>
          <div className="flex space-x-3">
            <button
              onClick={manualRefresh}
              disabled={loading}
              className="btn btn-primary disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              title="Refresh data"
            >
              <span>{loading ? '⏳' : '🔄'}</span>
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`btn text-sm ${viewMode === 'list' ? 'bg-white text-purple-600' : 'bg-purple-500 hover:bg-purple-600'}`}
            >
              📋 List
            </button>
            <button
              onClick={() => setViewMode('map')}
              className={`btn text-sm ${viewMode === 'map' ? 'bg-white text-purple-600' : 'bg-purple-500 hover:bg-purple-600'}`}
            >
              🗺️ Map
            </button>
            <Link href="/" className="btn ml-2 bg-purple-500 text-white">
              Home
            </Link>
          </div>
        </div>
      </div>

      <main className="max-w-7xl mx-auto p-6">
        {/* Global Messages */}
        {updateError && (
          <div className="mb-4 p-4 bg-red-50 border border-red-300 text-red-700 rounded-lg">
            ❌ {updateError}
          </div>
        )}
        {updateSuccess && (
          <div className="mb-4 p-4 bg-green-50 border border-green-300 text-green-700 rounded-lg">
            ✅ {updateSuccess}
          </div>
        )}

        {/* Map View */}
        {viewMode === 'map' && (
          <div className="mb-8">
            <div className="bg-white rounded-lg shadow-lg overflow-hidden border border-gray-200 h-96">
              <Suspense
                fallback={
                  <div className="flex items-center justify-center h-full">
                    <p className="text-gray-600">📍 Loading map...</p>
                  </div>
                }
              >
                <Map reports={reports} showUserLocation={true} onReportSelect={setSelectedReport} />
              </Suspense>
            </div>

            {/* Summary below map */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-8">
              <div className="bg-white rounded-lg shadow p-6">
                <div className="text-gray-600 text-sm font-semibold">Total Reports</div>
                <div className="text-4xl font-bold text-blue-600 mt-2">{stats.total}</div>
              </div>
              <div className="bg-white rounded-lg shadow p-6">
                <div className="text-gray-600 text-sm font-semibold">🔴 High Severity</div>
                <div className="text-4xl font-bold text-red-600 mt-2">{stats.high}</div>
              </div>
              <div className="bg-white rounded-lg shadow p-6">
                <div className="text-gray-600 text-sm font-semibold">🟠 Medium Severity</div>
                <div className="text-4xl font-bold text-yellow-600 mt-2">{stats.medium}</div>
              </div>
              <div className="bg-white rounded-lg shadow p-6">
                <div className="text-gray-600 text-sm font-semibold">🟡 Low Severity</div>
                <div className="text-4xl font-bold text-orange-600 mt-2">{stats.low}</div>
              </div>
            </div>
          </div>
        )}

        {/* List View */}
        {viewMode === 'list' && (
          <>
            {/* Statistics Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
              <div className="bg-white rounded-lg shadow p-6">
                <div className="text-gray-600 text-sm font-semibold">Total Reports</div>
                <div className="text-4xl font-bold text-blue-600 mt-2">{stats.total}</div>
              </div>

              <div className="bg-white rounded-lg shadow p-6">
                <div className="text-gray-600 text-sm font-semibold">🔴 High Severity</div>
                <div className="text-4xl font-bold text-red-600 mt-2">{stats.high}</div>
              </div>

              <div className="bg-white rounded-lg shadow p-6">
                <div className="text-gray-600 text-sm font-semibold">🟠 Medium Severity</div>
                <div className="text-4xl font-bold text-orange-600 mt-2">{stats.medium}</div>
              </div>

              <div className="bg-white rounded-lg shadow p-6">
                <div className="text-gray-600 text-sm font-semibold">🟡 Low Severity</div>
                <div className="text-4xl font-bold text-yellow-600 mt-2">{stats.low}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left - Reports List */}
              <div className="lg:col-span-2">
                <div className="bg-white rounded-lg shadow">
                  {/* Controls */}
                  <div className="p-6 border-b border-gray-200">
                    <h2 className="text-xl font-bold text-gray-800 mb-4">All Reports</h2>
                    <div className="flex flex-col sm:flex-row gap-4">
                      <div className="flex-1">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Filter by Severity
                        </label>
                        <select
                          value={filter}
                          onChange={(e) => setFilter(e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                        >
                          <option value="all">All Severities</option>
                          <option value="high">High</option>
                          <option value="medium">Medium</option>
                          <option value="low">Low</option>
                        </select>
                      </div>

                      <div className="flex-1">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Sort by
                        </label>
                        <select
                          value={sortBy}
                          onChange={(e) => setSortBy(e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                        >
                          <option value="newest">Newest First</option>
                          <option value="oldest">Oldest First</option>
                          <option value="severity">By Severity</option>
                        </select>
                      </div>

                      {/* Sort dropdown only - refresh button moved to header */}
                      <div className="w-full">
                        <select
                          value={sortBy}
                          onChange={(e) => setSortBy(e.target.value)}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-white text-gray-800"
                        >
                          <option value="newest">Newest First</option>
                          <option value="oldest">Oldest First</option>
                          <option value="severity">By Severity</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Reports List */}
                  <div className="divide-y divide-gray-200">
                    {loading ? (
                      <div className="p-8 text-center text-gray-500">Loading reports...</div>
                    ) : filteredReports.length === 0 ? (
                      <div className="p-8 text-center text-gray-500">No reports found</div>
                    ) : (
                      filteredReports.map((report) => (
                        <div
                          key={report._id}
                          onClick={() => setSelectedReport(report)}
                          className={`p-4 cursor-pointer hover:bg-gray-50 transition ${
                            selectedReport?._id === report._id
                              ? 'bg-purple-50 border-l-4 border-purple-600'
                              : ''
                          }`}
                        >
                          <div className="flex justify-between items-start">
                            <div className="flex-1">
                              <div className="flex items-center space-x-2 mb-1">
                                <span className="text-lg">
                                  {report.severity === 'low' && '🟡'}
                                  {report.severity === 'medium' && '🟠'}
                                  {report.severity === 'high' && '🔴'}
                                </span>
                                <h3 className="font-bold text-gray-800">
                                  {report.severity.toUpperCase()}
                                </h3>
                              </div>
                              <p className="text-sm text-gray-600 line-clamp-2">
                                {report.description}
                              </p>
                              <div className="text-xs text-gray-500 mt-2">
                                📍 {report.latitude.toFixed(4)}, {report.longitude.toFixed(4)} •{' '}
                                {report.createdAt
                                  ? new Date(report.createdAt).toLocaleDateString()
                                  : 'Date unknown'}
                              </div>
                            </div>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setShowDeleteConfirm(report._id);
                              }}
                              className="ml-2 text-red-600 hover:text-red-700 font-semibold text-sm"
                            >
                              Delete
                            </button>
                          </div>

                          {/* Delete Confirmation */}
                          {showDeleteConfirm === report._id && (
                            <div className="mt-3 p-3 bg-red-50 rounded border border-red-200">
                              <p className="text-sm text-red-800 mb-2">
                                Are you sure you want to delete this report?
                              </p>
                              <div className="flex space-x-2">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    deleteReport(report._id);
                                  }}
                                  className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded text-sm font-semibold"
                                >
                                  Delete
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setShowDeleteConfirm(null);
                                  }}
                                  className="bg-gray-300 hover:bg-gray-400 text-gray-800 px-3 py-1 rounded text-sm font-semibold"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Right - Details Panel */}
              <div className="lg:col-span-1">
                {selectedReport ? (
                  <div className="bg-white rounded-lg shadow p-6 sticky top-6">
                    <h3 className="text-lg font-bold text-gray-800 mb-4">Report Details</h3>

                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-500 mb-1">
                          SEVERITY
                        </label>
                        <div className="flex gap-2">
                          {['low', 'medium', 'high'].map((sev) => (
                            <button
                              key={sev}
                              onClick={() => updateReportStatus(selectedReport._id, sev)}
                              className={`flex-1 py-2 px-3 rounded font-semibold text-sm transition ${
                                selectedReport.severity === sev
                                  ? sev === 'high'
                                    ? 'bg-red-600 text-white'
                                    : sev === 'medium'
                                      ? 'bg-orange-600 text-white'
                                      : 'bg-yellow-600 text-white'
                                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                              }`}
                            >
                              {sev.charAt(0).toUpperCase() + sev.slice(1)}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-500 mb-1">
                          STATUS
                        </label>
                        <div className="flex gap-2 flex-col">
                          {['open', 'in-progress', 'resolved'].map((status) => (
                            <button
                              key={status}
                              onClick={() =>
                                updateReportResolutionStatus(selectedReport._id, status)
                              }
                              className={`py-2 px-3 rounded font-semibold text-sm transition ${
                                selectedReport.status === status
                                  ? status === 'open'
                                    ? 'bg-blue-600 text-white'
                                    : status === 'in-progress'
                                      ? 'bg-purple-600 text-white'
                                      : 'bg-green-600 text-white'
                                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                              }`}
                            >
                              {status === 'open' && '🔵 Open'}
                              {status === 'in-progress' && '🟣 In Progress'}
                              {status === 'resolved' && '✅ Resolved'}
                            </button>
                          ))}
                        </div>
                        {selectedReport.status === 'resolved' && selectedReport.resolvedAt && (
                          <p className="text-xs text-gray-500 mt-2">
                            Resolved on: {new Date(selectedReport.resolvedAt).toLocaleString()}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-500 mb-1">
                          DESCRIPTION
                        </label>
                        {editingId === selectedReport._id ? (
                          <div className="space-y-2">
                            <textarea
                              value={editingDescription}
                              onChange={(e) => setEditingDescription(e.target.value)}
                              className="w-full p-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                              rows="4"
                            />
                            <div className="flex gap-2">
                              <button
                                onClick={() =>
                                  updateReportDescription(selectedReport._id, editingDescription)
                                }
                                className="flex-1 bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded text-sm font-semibold"
                              >
                                Save
                              </button>
                              <button
                                onClick={() => {
                                  setEditingId(null);
                                  setEditingDescription(null);
                                }}
                                className="flex-1 bg-gray-300 hover:bg-gray-400 text-gray-800 px-3 py-1 rounded text-sm font-semibold"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div>
                            <p className="text-gray-700 text-sm bg-gray-50 p-3 rounded mb-2">
                              {selectedReport.description}
                            </p>
                            <button
                              onClick={() => {
                                setEditingId(selectedReport._id);
                                setEditingDescription(selectedReport.description);
                              }}
                              className="w-full bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded text-sm font-semibold"
                            >
                              ✏️ Edit Description
                            </button>
                          </div>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-500 mb-1">
                          LOCATION
                        </label>
                        <div className="bg-gray-50 p-3 rounded space-y-2">
                          <p className="text-gray-700 text-sm font-semibold">
                            {addressCache[
                              `${selectedReport.latitude},${selectedReport.longitude}`
                            ] || 'Loading address...'}
                          </p>
                          <p className="text-gray-600 text-xs font-mono">
                            Lat: {selectedReport.latitude.toFixed(6)}
                            <br />
                            Lng: {selectedReport.longitude.toFixed(6)}
                          </p>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-500 mb-1">
                          CREATED
                        </label>
                        <p className="text-gray-700 text-sm">
                          {new Date(selectedReport.createdAt).toLocaleString()}
                        </p>
                      </div>

                      <div className="pt-4">
                        <button
                          onClick={() => {
                            setShowDeleteConfirm(selectedReport._id);
                          }}
                          className="w-full bg-red-600 hover:bg-red-700 text-white py-2 rounded font-semibold transition"
                        >
                          Delete Report
                        </button>
                      </div>

                      {showDeleteConfirm === selectedReport._id && (
                        <div className="p-3 bg-red-50 rounded border border-red-200">
                          <p className="text-sm text-red-800 mb-2">Confirm deletion?</p>
                          <div className="flex space-x-2">
                            <button
                              onClick={() => {
                                deleteReport(selectedReport._id);
                                setSelectedReport(null);
                              }}
                              className="flex-1 bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded text-sm font-semibold"
                            >
                              Confirm
                            </button>
                            <button
                              onClick={() => setShowDeleteConfirm(null)}
                              className="flex-1 bg-gray-300 hover:bg-gray-400 text-gray-800 px-3 py-1 rounded text-sm font-semibold"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="bg-white rounded-lg shadow p-6 text-center text-gray-500">
                    <p>Select a report to view details</p>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
