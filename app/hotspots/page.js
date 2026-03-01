'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { createHotspots, getTopHotspots } from '@/lib/hotspots';

export default function HotspotsPage() {
  const [reports, setReports] = useState([]);
  const [hotspots, setHotspots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedHotspot, setSelectedHotspot] = useState(null);
  const [filterSeverity, setFilterSeverity] = useState('all');

  // Fetch reports and calculate hotspots
  const fetchAndAnalyze = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/reports?limit=1000&sort=newest');
      let data = null;
      try {
        const text = await response.text();
        data = text ? JSON.parse(text) : null;
      } catch (err) {
        console.warn('Non-JSON response from /api/reports', err);
        data = null;
      }

      const reportData = data?.data?.reports || data?.data || [];
      const reportsArray = Array.isArray(reportData) ? reportData : [];
      
      if (reportsArray.length > 0) {
        setReports(reportsArray);
        const calculatedHotspots = createHotspots(reportsArray);
        setHotspots(calculatedHotspots);
      }
    } catch (error) {
      console.error('Error fetching reports:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAndAnalyze();
    const interval = setInterval(fetchAndAnalyze, 60000); // Update every minute
    return () => clearInterval(interval);
  }, [fetchAndAnalyze]);

  const filteredHotspots = filterSeverity === 'all' 
    ? hotspots 
    : hotspots.filter((h) => h.severity_level === filterSeverity);

  const topHotspots = getTopHotspots(filteredHotspots, 15);

  return (
    <main className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-gradient-to-r from-red-600 to-red-800 text-white p-4 shadow-lg sticky top-0 z-40">
        <div className="max-w-7xl mx-auto">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center space-x-3">
              <span className="text-3xl">🔥</span>
              <div>
                <h1 className="text-3xl font-bold">Road Hotspots</h1>
                <p className="text-red-100 text-sm">Real-time Critical Areas Analysis</p>
              </div>
            </div>
            <Link
              href="/"
              className="bg-red-500 hover:bg-red-600 px-4 py-2 rounded-lg font-semibold transition"
            >
              ← Back to Map
            </Link>
          </div>

          {/* Stats Bar */}
          <div className="grid grid-cols-4 gap-4 text-sm">
            <div className="bg-red-700 bg-opacity-50 p-3 rounded">
              <p className="text-red-100">Total Hotspots</p>
              <p className="text-2xl font-bold">{hotspots.length}</p>
            </div>
            <div className="bg-red-700 bg-opacity-50 p-3 rounded">
              <p className="text-red-100">Total Reports</p>
              <p className="text-2xl font-bold">{reports.length}</p>
            </div>
            <div className="bg-red-700 bg-opacity-50 p-3 rounded">
              <p className="text-red-100">Critical Areas</p>
              <p className="text-2xl font-bold">{hotspots.filter((h) => h.severity_level === 'high').length}</p>
            </div>
            <div className="bg-red-700 bg-opacity-50 p-3 rounded">
              <p className="text-red-100">Avg Reports/Zone</p>
              <p className="text-2xl font-bold">
                {hotspots.length > 0 ? (reports.length / hotspots.length).toFixed(1) : '0'}
              </p>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-6">
        {/* Filter Buttons */}
        <div className="mb-6 flex gap-3">
          {['all', 'high', 'medium', 'low'].map((severity) => (
            <button
              key={severity}
              onClick={() => setFilterSeverity(severity)}
              className={`px-4 py-2 rounded-lg font-semibold transition ${
                filterSeverity === severity
                  ? 'bg-red-600 text-white'
                  : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-300'
              }`}
            >
              {severity === 'all' && '📊 All Areas'}
              {severity === 'high' && '🔴 Critical'}
              {severity === 'medium' && '🟠 Moderate'}
              {severity === 'low' && '🟡 Minor'}
            </button>
          ))}
          <button
            onClick={fetchAndAnalyze}
            disabled={loading}
            className="ml-auto bg-blue-500 hover:bg-blue-600 disabled:opacity-50 text-white px-4 py-2 rounded-lg font-semibold"
          >
            {loading ? '⟳ Analyzing...' : '⟳ Refresh'}
          </button>
        </div>

        {/* Info Box */}
        <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <p className="text-sm text-blue-900">
            <strong>💡 Smart Hotspot Detection:</strong> Areas are automatically clustered based on proximity (within 500m). 
            Impact scores combine report frequency, severity, community verification, and recency to prioritize 
            where municipalities should focus maintenance efforts.
          </p>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <p className="text-gray-600">🔍 Analyzing road conditions...</p>
          </div>
        ) : topHotspots.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-lg">
            <p className="text-gray-600">No hotspots detected. Great news! 🎉</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Hotspots List */}
            <div className="lg:col-span-2 space-y-4">
              {topHotspots.map((hotspot, index) => (
                <div
                  key={hotspot.id}
                  onClick={() => setSelectedHotspot(hotspot)}
                  className={`p-4 rounded-lg border-2 cursor-pointer transition ${
                    selectedHotspot?.id === hotspot.id
                      ? 'bg-red-50 border-red-500 shadow-lg'
                      : 'bg-white border-gray-200 hover:border-red-300 hover:shadow-md'
                  }`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">
                        {index + 1 === 1 ? '🔥' : index + 1 === 2 ? '🌋' : index + 1 === 3 ? '⚠️' : '🔴'}
                      </span>
                      <div>
                        <p className="font-bold text-gray-900">Hotspot #{index + 1}</p>
                        <p className="text-sm text-gray-600">
                          📍 {hotspot.center.latitude.toFixed(4)}, {hotspot.center.longitude.toFixed(4)}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`text-3xl font-bold ${
                        hotspot.severity_level === 'high' ? 'text-red-600' :
                        hotspot.severity_level === 'medium' ? 'text-orange-600' :
                        'text-yellow-600'
                      }`}>
                        {hotspot.impactScore}
                      </p>
                      <p className="text-xs text-gray-500">Impact Score</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 mb-3">
                    <div className="bg-red-50 p-2 rounded text-center">
                      <p className="text-sm font-bold text-red-700">{hotspot.severity.high}</p>
                      <p className="text-xs text-red-600">Critical</p>
                    </div>
                    <div className="bg-orange-50 p-2 rounded text-center">
                      <p className="text-sm font-bold text-orange-700">{hotspot.severity.medium}</p>
                      <p className="text-xs text-orange-600">Moderate</p>
                    </div>
                    <div className="bg-yellow-50 p-2 rounded text-center">
                      <p className="text-sm font-bold text-yellow-700">{hotspot.severity.low}</p>
                      <p className="text-xs text-yellow-600">Minor</p>
                    </div>
                  </div>

                  <div className="flex justify-between items-center text-xs">
                    <span className="text-gray-600">
                      📊 {hotspot.reportCount} report{hotspot.reportCount !== 1 ? 's' : ''} • 
                      ✅ {hotspot.avgVerification.toFixed(0)}% verified
                    </span>
                    <span className="text-gray-500">
                      Last: {hotspot.lastReportDate.toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Details Panel */}
            <div className="lg:col-span-1">
              {selectedHotspot ? (
                <div className="sticky top-24 bg-white p-5 rounded-lg border-2 border-red-200">
                  <h3 className="font-bold text-lg mb-4">📌 Zone Details</h3>

                  <div className="space-y-3">
                    <div className="p-3 bg-red-50 rounded">
                      <p className="text-xs text-gray-600">Impact Score</p>
                      <p className="text-2xl font-bold text-red-600">{selectedHotspot.impactScore}</p>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="p-2 bg-gray-50 rounded text-center">
                        <p className="text-2xl font-bold">{selectedHotspot.reportCount}</p>
                        <p className="text-xs text-gray-600">Reports</p>
                      </div>
                      <div className="p-2 bg-gray-50 rounded text-center">
                        <p className="text-2xl font-bold">{Math.round(selectedHotspot.radius)}m</p>
                        <p className="text-xs text-gray-600">Radius</p>
                      </div>
                    </div>

                    <div>
                      <p className="text-xs text-gray-600 mb-1">Verification Level</p>
                      <div className="w-full bg-gray-300 rounded-full h-2">
                        <div
                          className="bg-green-500 h-2 rounded-full"
                          style={{ width: `${selectedHotspot.avgVerification}%` }}
                        />
                      </div>
                      <p className="text-xs text-gray-600 mt-1">
                        {selectedHotspot.avgVerification.toFixed(0)}% community verified
                      </p>
                    </div>

                    <div className="pt-3 border-t">
                      <p className="text-xs font-semibold text-gray-700 mb-2">Severity Breakdown</p>
                      <div className="space-y-1 text-sm">
                        <p>🔴 High: <span className="font-bold">{selectedHotspot.severity.high}</span></p>
                        <p>🟠 Medium: <span className="font-bold">{selectedHotspot.severity.medium}</span></p>
                        <p>🟡 Low: <span className="font-bold">{selectedHotspot.severity.low}</span></p>
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        // Navigate to map with this area centered
                        const lat = selectedHotspot.center.latitude;
                        const lng = selectedHotspot.center.longitude;
                        window.location.href = `/map?center=${lat},${lng}`;
                      }}
                      className="w-full bg-blue-500 hover:bg-blue-600 text-white py-2 rounded font-semibold mt-4"
                    >
                      View on Map
                    </button>
                  </div>
                </div>
              ) : (
                <div className="bg-gray-100 p-5 rounded-lg text-center text-gray-600">
                  👆 Select a hotspot to view details
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
