'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import Navbar from '@/app/components/Navbar';

export default function Home() {
  const { data: session } = useSession();
  const [reportCount, setReportCount] = useState(0);
  const [stats, setStats] = useState({ high: 0, medium: 0, low: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [recentReports, setRecentReports] = useState([]);

  useEffect(() => {
    const fetchReportCount = async () => {
      // Initialize default values FIRST
      const defaultReports = [];
      const defaultStats = { high: 0, medium: 0, low: 0 };
      
      // Safe validator function
      const validateReports = (value) => {
        if (!Array.isArray(value)) {
          console.warn('⚠️ Reports validation failed, value is:', typeof value, value);
          return defaultReports;
        }
        return value;
      };
      
      try {
        setError(null);
        const response = await fetch('/api/reports?minimal=true');

        if (!response.ok) {
          throw new Error(`API error: ${response.status}`);
        }

        let data = null;
        try {
          const text = await response.text();
          data = text ? JSON.parse(text) : {};
        } catch (err) {
          console.warn('Non-JSON or empty response from /api/reports', err);
          data = {};
        }

        console.log('📦 Raw API response:', { data });

        // BULLETPROOF: Extract reports with multiple fallbacks
        let reports = defaultReports;
        
        // Try multiple extraction paths
        if (data && data.data && data.data.reports && Array.isArray(data.data.reports)) {
          console.log('✅ Extracted from data.data.reports');
          reports = data.data.reports;
        } else if (data && data.reports && Array.isArray(data.reports)) {
          console.log('✅ Extracted from data.reports');
          reports = data.reports;
        } else if (data && data.data && Array.isArray(data.data)) {
          console.log('✅ Extracted from data.data');
          reports = data.data;
        } else if (Array.isArray(data)) {
          console.log('✅ Extracted from data directly');
          reports = data;
        } else {
          console.log('⚠️ No extraction path matched, using default');
          reports = defaultReports;
        }
        
        // Validate extracted reports
        reports = validateReports(reports);
        
        // FINAL CHECK: Ensure reports is ALWAYS an array before any operations
        if (!Array.isArray(reports)) {
          console.error('❌ CRITICAL: reports is still not an array after validation');
          reports = defaultReports;
        }
        
        // Now safely use reports - it's guaranteed to be an array
        let count = 0;
        let recentList = [];
        let stats = { high: 0, medium: 0, low: 0 };
        
        try {
          if (Array.isArray(reports) && reports.length > 0) {
            count = reports.length;
            recentList = reports.slice(0, 5);
            stats = {
              high: reports.filter(r => r?.severity === 'high').length,
              medium: reports.filter(r => r?.severity === 'medium').length,
              low: reports.filter(r => r?.severity === 'low').length,
            };
          }
        } catch (sliceError) {
          console.error('❌ Error processing reports:', sliceError);
          count = 0;
          recentList = [];
          stats = { high: 0, medium: 0, low: 0 };
        }
        
        setReportCount(count);
        setRecentReports(recentList);
        setStats(stats);
      } catch (error) {
        console.error('Error fetching reports:', error);
        setError('Failed to load report statistics');
        // Set default values on error
        setReportCount(0);
        setStats({ high: 0, medium: 0, low: 0 });
        setRecentReports([]);
      } finally {
        setLoading(false);
      }
    };

    // Fetch immediately
    fetchReportCount();

    // Set up interval for updates
    const interval = setInterval(fetchReportCount, 10000);
    return () => clearInterval(interval);
  }, []);

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'high':
        return 'text-red-600 bg-red-50';
      case 'medium':
        return 'text-orange-600 bg-orange-50';
      case 'low':
        return 'text-yellow-600 bg-yellow-50';
      default:
        return 'text-gray-600 bg-gray-50';
    }
  };

  const getSeverityEmoji = (severity) => {
    switch (severity) {
      case 'high':
        return '🔴';
      case 'medium':
        return '🟠';
      case 'low':
        return '🟡';
      default:
        return '⚪';
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <Navbar />

      {/* Hero Section */}
      <section className="max-w-6xl mx-auto px-6 py-20">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
          {/* Left Content */}
          <div className="space-y-6">
            <h2 className="text-5xl font-bold text-gray-800 leading-tight">
              Report Potholes, <span className="text-blue-600">Fix Roads</span>
            </h2>
            <p className="text-xl text-gray-600">
              Help your community identify and report potholes in real-time. Our interactive map
              makes it easy to track road hazards and improve infrastructure quality.
            </p>

            <div className="space-y-4">
              <div className="flex items-start space-x-4">
                <div className="flex-shrink-0">
                  <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold">
                    ✓
                  </div>
                </div>
                <div>
                  <h3 className="font-semibold text-gray-800">Real-Time Reporting</h3>
                  <p className="text-gray-600">
                    Report potholes instantly with your precise location
                  </p>
                </div>
              </div>

              <div className="flex items-start space-x-4">
                <div className="flex-shrink-0">
                  <div className="w-8 h-8 bg-green-600 rounded-full flex items-center justify-center text-white font-bold">
                    ✓
                  </div>
                </div>
                <div>
                  <h3 className="font-semibold text-gray-800">Interactive Map</h3>
                  <p className="text-gray-600">View all reports on a beautiful, interactive map</p>
                </div>
              </div>

              <div className="flex items-start space-x-4">
                <div className="flex-shrink-0">
                  <div className="w-8 h-8 bg-purple-600 rounded-full flex items-center justify-center text-white font-bold">
                    ✓
                  </div>
                </div>
                <div>
                  <h3 className="font-semibold text-gray-800">Community Driven</h3>
                  <p className="text-gray-600">Work together to improve road safety</p>
                </div>
              </div>
            </div>

            <Link
              href="/map"
              className="inline-block bg-blue-600 hover:bg-blue-700 text-white px-8 py-3 rounded-lg font-semibold text-lg transition transform hover:scale-105"
            >
              Start Reporting →
            </Link>
          </div>

          {/* Right Stats */}
          <div className="space-y-6">
            {error && (
              <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-lg">
                <p className="text-yellow-800 text-sm">{error}</p>
              </div>
            )}

            <div className="bg-white rounded-lg shadow-lg p-8 transform hover:scale-105 transition">
              <div className="text-center">
                <div className="text-5xl font-bold text-blue-600 mb-2">
                  {loading ? <span className="inline-block animate-pulse">...</span> : reportCount}
                </div>
                <p className="text-gray-600 font-semibold">Active Reports</p>
                <p className="text-sm text-gray-500 mt-2">Pothole reports in your area</p>
              </div>
            </div>

            {/* Severity Breakdown */}
            <div className="bg-white rounded-lg shadow-lg p-8 space-y-4">
              <h3 className="text-lg font-bold text-gray-800">Severity Breakdown</h3>
              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-red-600 font-semibold">🔴 High Severity</span>
                    <span className="text-2xl font-bold text-red-600">
                      {loading ? '...' : stats.high}
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-red-600 h-2 rounded-full transition-all duration-500"
                      style={{
                        width: reportCount > 0 ? `${(stats.high / reportCount) * 100}%` : '0%',
                      }}
                    ></div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-orange-600 font-semibold">🟠 Medium Severity</span>
                    <span className="text-2xl font-bold text-orange-600">
                      {loading ? '...' : stats.medium}
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-orange-600 h-2 rounded-full transition-all duration-500"
                      style={{
                        width: reportCount > 0 ? `${(stats.medium / reportCount) * 100}%` : '0%',
                      }}
                    ></div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-yellow-600 font-semibold">🟡 Low Severity</span>
                    <span className="text-2xl font-bold text-yellow-600">
                      {loading ? '...' : stats.low}
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-yellow-600 h-2 rounded-full transition-all duration-500"
                      style={{
                        width: reportCount > 0 ? `${(stats.low / reportCount) * 100}%` : '0%',
                      }}
                    ></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Recent Reports Section */}
      {Array.isArray(recentReports) && recentReports.length > 0 && (
        <section className="bg-white py-16">
          <div className="max-w-6xl mx-auto px-6">
            <h2 className="text-3xl font-bold text-gray-800 mb-8">Recent Reports</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {recentReports.map((report) => (
                <div
                  key={report._id}
                  className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-lg p-6 border border-gray-200 hover:shadow-lg transition"
                >
                  <div className="flex items-start justify-between mb-3">
                    <span
                      className={`px-3 py-1 rounded-full text-sm font-semibold ${getSeverityColor(report.severity)}`}
                    >
                      {getSeverityEmoji(report.severity)} {report.severity.toUpperCase()}
                    </span>
                    <span className="text-xs text-gray-500">
                      {report.createdAt
                        ? new Date(report.createdAt).toLocaleDateString()
                        : 'Unknown'}
                    </span>
                  </div>
                  <p className="text-gray-700 text-sm mb-4 line-clamp-2">{report.description}</p>
                  <div className="flex items-center text-xs text-gray-600 space-x-4">
                    <span>
                      📍 {report.latitude?.toFixed(4)}, {report.longitude?.toFixed(4)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <div className="text-center mt-8">
              <Link
                href="/map"
                className="inline-block bg-blue-600 hover:bg-blue-700 text-white px-8 py-2 rounded-lg font-semibold transition"
              >
                View All Reports →
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Features Section */}
      <section className="bg-white py-16 mt-12">
        <div className="max-w-6xl mx-auto px-6">
          <h2 className="text-3xl font-bold text-center text-gray-800 mb-12">Features</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
            <div className="text-center p-6 bg-blue-50 rounded-lg hover:shadow-lg transition">
              <div className="text-5xl mb-4">📍</div>
              <h3 className="text-xl font-bold text-gray-800 mb-2">Precise Location</h3>
              <p className="text-gray-600">Use GPS to pinpoint exact pothole locations</p>
            </div>

            <div className="text-center p-6 bg-green-50 rounded-lg hover:shadow-lg transition">
              <div className="text-5xl mb-4">⚠️</div>
              <h3 className="text-xl font-bold text-gray-800 mb-2">Severity Levels</h3>
              <p className="text-gray-600">Mark potholes as low, medium, or high severity</p>
            </div>

            <div className="text-center p-6 bg-purple-50 rounded-lg hover:shadow-lg transition">
              <div className="text-5xl mb-4">📊</div>
              <h3 className="text-xl font-bold text-gray-800 mb-2">Admin Dashboard</h3>
              <p className="text-gray-600">Manage and track all reports from control panel</p>
            </div>
          </div>

          {/* Unique Feature Highlight */}
          <div className="mt-8 p-6 bg-gradient-to-r from-red-50 to-orange-50 rounded-xl border-2 border-red-200 text-center">
            <div className="text-5xl mb-4">🔥</div>
            <h3 className="text-2xl font-bold text-gray-800 mb-3">Intelligent Hotspot Detection</h3>
            <p className="text-gray-700 mb-4 max-w-2xl mx-auto">
              Our <strong>Smart Hotspot Analysis</strong> automatically clusters nearby pothole reports into critical zones,
              calculates impact scores based on community verification, and prioritizes maintenance efforts. Unlike traditional
              systems, we combine real-time data with community credibility scoring to identify where roads are truly deteriorating fastest.
            </p>
            <Link
              href="/hotspots"
              className="inline-block bg-red-600 hover:bg-red-700 text-white px-8 py-3 rounded-lg font-bold transition"
            >
              🔥 Explore Hotspots
            </Link>
          </div>
        </div>
      </section>



      {/* Footer */}
      <footer className="bg-gray-800 text-white py-8 mt-16">
        <div className="max-w-6xl mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
            <div>
              <h3 className="font-bold mb-4">About RoadWatch</h3>
              <p className="text-gray-300 text-sm">
                Empowering communities to maintain safer roads through collaborative pothole
                reporting.
              </p>
            </div>
            <div>
              <h3 className="font-bold mb-4">Quick Links</h3>
              <ul className="space-y-2 text-sm">
                <li>
                  <Link href="/map" className="text-gray-300 hover:text-white">
                    View Map
                  </Link>
                </li>
                <li>
                  <Link href="/login" className="text-gray-300 hover:text-white">
                    Login
                  </Link>
                </li>
                <li>
                  <Link href="/register" className="text-gray-300 hover:text-white">
                    Register
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="font-bold mb-4">Support</h3>
              <ul className="space-y-2 text-sm">
                <li>
                  <a href="#" className="text-gray-300 hover:text-white">
                    Help Center
                  </a>
                </li>
                <li>
                  <a href="#" className="text-gray-300 hover:text-white">
                    Contact Us
                  </a>
                </li>
                <li>
                  <a href="#" className="text-gray-300 hover:text-white">
                    Privacy Policy
                  </a>
                </li>
              </ul>
            </div>
          </div>
          <div className="border-t border-gray-700 pt-8 text-center text-gray-300">
            <p>&copy; 2025 RoadWatch. Helping communities maintain safer roads.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
