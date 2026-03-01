'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { getAddressFromCoordinates } from '@/lib/geocoding';

export default function ReportModal({ report, isOpen, onClose, onStatusChange }) {
  const [updating, setUpdating] = useState(false);
  const [address, setAddress] = useState('Loading address...');
  const [loadingAddress, setLoadingAddress] = useState(true);
  const [userVote, setUserVote] = useState(null);
  const [verificationData, setVerificationData] = useState(null);
  const [votingLoading, setVotingLoading] = useState(false);


  // Fetch address when modal opens or report changes
  useEffect(() => {
    if (isOpen && report) {
      setLoadingAddress(true);
      const reportData = {
        _id: report._id || 'unknown',
        severity: report.severity || 'medium',
        status: report.status || 'open',
        latitude: typeof report.latitude === 'number' ? report.latitude : 0,
        longitude: typeof report.longitude === 'number' ? report.longitude : 0,
        description: report.description || '(No description provided)',
        images: report.images || [],
        createdAt: report.createdAt || new Date().toISOString(),
        views: report.views || 0,
      };
      getAddressFromCoordinates(reportData.latitude, reportData.longitude)
        .then((result) => {
          setAddress(result.address);
          setLoadingAddress(false);
        })
        .catch((error) => {
          if (process.env.NODE_ENV === 'development') console.error('Error fetching address:', error);
          setAddress('Address not available');
          setLoadingAddress(false);
        });
    }
  }, [isOpen, report]);

  // Only render when open and report is available (hooks above must run unconditionally)
  if (!isOpen || !report) return null;

  // Handle minimal report data (might not have description or full details)
  const reportData = {
    _id: report._id || 'unknown',
    severity: report.severity || 'medium',
    status: report.status || 'open',
    latitude: typeof report.latitude === 'number' ? report.latitude : 0,
    longitude: typeof report.longitude === 'number' ? report.longitude : 0,
    description: report.description || '(No description provided)',
    images: report.images || [],
    createdAt: report.createdAt || new Date().toISOString(),
    views: report.views || 0,
  };

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'low':
        return 'text-yellow-600 bg-yellow-100';
      case 'medium':
        return 'text-orange-600 bg-orange-100';
      case 'high':
        return 'text-red-600 bg-red-100';
      default:
        return 'text-gray-600 bg-gray-100';
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'open':
        return 'text-blue-600 bg-blue-100';
      case 'in-progress':
        return 'text-purple-600 bg-purple-100';
      case 'resolved':
        return 'text-green-600 bg-green-100';
      default:
        return 'text-gray-600 bg-gray-100';
    }
  };

  const getSeverityEmoji = (severity) => {
    switch (severity) {
      case 'low':
        return '�';
      case 'medium':
        return '🟠';
      case 'high':
        return '🔴';
      default:
        return '⚪';
    }
  };

  const getStatusEmoji = (status) => {
    switch (status) {
      case 'open':
        return '🔵';
      case 'in-progress':
        return '🟣';
      case 'resolved':
        return '✅';
      default:
        return '⚪';
    }
  };

  const daysAgo = Math.floor((Date.now() - new Date(reportData.createdAt).getTime()) / (1000 * 60 * 60 * 24));

  const handleVote = async (voteType) => {
    setVotingLoading(true);
    try {
      const response = await fetch(`/api/reports/${reportData._id}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voteType }),
      });
      let data = null;
      try {
        const text = await response.text();
        data = text ? JSON.parse(text) : null;
      } catch (err) {
        console.warn('Non-JSON response from verify endpoint', err);
        data = null;
      }
      if (data && data.success && data.data) {
        setVerificationData(data.data.verification);
        setUserVote(data.data.userVote);
      }
    } catch (error) {
      console.error('Error voting:', error);
    } finally {
      setVotingLoading(false);
    }
  };

  const handleStatusChange = async (newStatus) => {
    setUpdating(true);
    try {
      const response = await fetch(`/api/reports/${reportData._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      let data = null;
      try {
        const text = await response.text();
        data = text ? JSON.parse(text) : null;
      } catch (err) {
        console.warn('Non-JSON or empty response from update status', err);
        data = null;
      }
      if (data && data.success && onStatusChange) {
        onStatusChange(reportData._id, newStatus);
        setTimeout(() => onClose(), 500);
      }
    } catch (error) {
      console.error('Error updating status:', error);
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-indigo-600 text-white p-6 flex justify-between items-start">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-3">
              <span className="text-2xl" aria-hidden="true">{getSeverityEmoji(reportData.severity)}</span>
              <span
                className={`px-3 py-1 rounded-full text-sm font-semibold ${getSeverityColor(reportData.severity)}`}
              >
                {reportData.severity.toUpperCase()}
              </span>
              <span
                className={`px-3 py-1 rounded-full text-sm font-semibold ${getStatusColor(reportData.status)}`}
              >
                <span aria-hidden="true">{getStatusEmoji(reportData.status)}</span> {reportData.status.replace('-', ' ').toUpperCase()}
              </span>
            </div>
            <h2 className="text-2xl font-bold" id="modal-title">Report Details</h2>
          </div>
          <button
            onClick={onClose}
            className="text-xl font-bold hover:bg-white hover:bg-opacity-20 w-8 h-8 flex items-center justify-center rounded focus:outline-none focus:ring-2 focus:ring-white"
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Location Info */}
          <section className="bg-gray-50 p-4 rounded-lg" aria-labelledby="location-heading">
            <h3 className="font-bold text-gray-800 mb-3 flex items-center gap-2" id="location-heading">
              <span aria-hidden="true">📍</span> Location Details
            </h3>
            <div className="space-y-4">
              {/* Address */}
              <div>
                <p className="text-sm text-gray-600" id="address-label">Address</p>
                <p className="font-semibold text-gray-800" aria-labelledby="address-label">
                  {loadingAddress ? (
                    <span className="text-gray-500 italic">Loading address...</span>
                  ) : (
                    address
                  )}
                </p>
              </div>

              {/* Coordinates Grid */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-600" id="lat-label">Latitude</p>
                  <p className="font-mono font-semibold text-gray-800" aria-labelledby="lat-label">
                    {reportData.latitude.toFixed(6)}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600" id="lng-label">Longitude</p>
                  <p className="font-mono font-semibold text-gray-800" aria-labelledby="lng-label">
                    {reportData.longitude.toFixed(6)}
                  </p>
                </div>
              </div>

              {/* Google Maps Link */}
              <div>
                <a
                  href={`https://www.google.com/maps?q=${reportData.latitude},${reportData.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:underline text-sm flex items-center gap-1 focus:outline-none focus:ring-2 focus:ring-blue-500 rounded px-1"
                >
                  <span aria-hidden="true">🔗</span> Open in Google Maps
                </a>
              </div>
            </div>
          </section>

          {/* Description */}
          <section aria-labelledby="description-heading">
            <h3 className="font-bold text-gray-800 mb-2 flex items-center gap-2" id="description-heading"><span aria-hidden="true">📝</span> Description</h3>
            <p className="text-gray-700 bg-gray-50 p-4 rounded-lg leading-relaxed">
              {reportData.description}
            </p>
          </section>

          {/* Community Verification Section */}
          <section className="bg-blue-50 p-4 rounded-lg border border-blue-200" aria-labelledby="verification-heading">
            <h3 className="font-bold text-gray-800 mb-3 flex items-center gap-2" id="verification-heading">
              <span aria-hidden="true">✓</span> Community Verification
            </h3>
            <p className="text-xs text-gray-600 mb-3">
              Help verify this report. Your vote helps identify genuine pothole reports.
            </p>
            
            <div className="mb-3">
              <div className="flex gap-2 mb-2">
                <button
                  onClick={() => handleVote('upvote')}
                  disabled={votingLoading}
                  className={`flex-1 py-2 px-3 rounded-lg font-semibold transition text-sm ${
                    userVote === 'upvote'
                      ? 'bg-green-500 text-white'
                      : 'bg-white border border-green-300 text-green-700 hover:bg-green-50'
                  } disabled:opacity-50`}
                >
                  👍 Accurate
                </button>
                <button
                  onClick={() => handleVote('downvote')}
                  disabled={votingLoading}
                  className={`flex-1 py-2 px-3 rounded-lg font-semibold transition text-sm ${
                    userVote === 'downvote'
                      ? 'bg-red-500 text-white'
                      : 'bg-white border border-red-300 text-red-700 hover:bg-red-50'
                  } disabled:opacity-50`}
                >
                  👎 Inaccurate
                </button>
              </div>
              
              {verificationData && (
                <div className="mt-3 p-3 bg-white rounded border border-gray-200">
                  <div className="flex justify-between items-center mb-2">
                    <p className="text-xs font-semibold text-gray-700">
                      {verificationData.percentage}% Community Verified
                    </p>
                    <p className="text-xs text-gray-600">
                      {verificationData.totalVotes} vote{verificationData.totalVotes !== 1 ? 's' : ''}
                    </p>
                  </div>
                  <div className="w-full bg-gray-300 rounded-full h-2 mb-2">
                    <div
                      className="bg-green-500 h-2 rounded-full transition-all"
                      style={{ width: `${verificationData.percentage}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-gray-600">
                    <span>👍 {verificationData.upvotes}</span>
                    <span>👎 {verificationData.downvotes}</span>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Images Gallery */}
          {reportData.images && reportData.images.length > 0 && (
            <div>
              <h3 className="font-bold text-gray-800 mb-3 flex items-center gap-2">
                📸 Report Images ({reportData.images.length})
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {reportData.images.map((image, index) => (
                  <div key={index} className="relative group">
                    <div className="w-full h-40 relative rounded-lg overflow-hidden border border-gray-300">
                      <Image
                        src={image.url}
                        alt={image.caption || `Report image ${index + 1}`}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-cover"
                        unoptimized
                      />
                    </div>
                    <div className="absolute inset-0 bg-black bg-opacity-0 hover:bg-opacity-50 rounded-lg transition flex items-center justify-center">
                      <p className="text-white text-sm opacity-0 group-hover:opacity-100 transition">
                        {image.caption || `Image ${index + 1}`}
                      </p>
                    </div>
                    <div className="absolute top-2 right-2 bg-blue-600 text-white text-xs px-2 py-1 rounded">
                      {index + 1}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Timestamp & Stats */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-blue-50 p-4 rounded-lg">
              <p className="text-sm text-gray-600">Reported</p>
              <p className="font-semibold text-gray-800">
                {new Date(reportData.createdAt).toLocaleDateString()}
              </p>
              <p className="text-xs text-gray-500">
                {daysAgo === 0 ? 'Today' : `${daysAgo} day${daysAgo !== 1 ? 's' : ''} ago`}
              </p>
            </div>
            <div className="bg-green-50 p-4 rounded-lg">
              <p className="text-sm text-gray-600">Views</p>
              <p className="font-semibold text-gray-800">{reportData.views || 0}</p>
              <p className="text-xs text-gray-500">Community engagement</p>
            </div>
          </div>

          {/* Status Management */}
          <section className="border-t pt-6" aria-labelledby="status-heading">
            <h3 className="font-bold text-gray-800 mb-3" id="status-heading">Update Status</h3>
            <div className="grid grid-cols-3 gap-3">
                {['open', 'in-progress', 'resolved'].map((s) => (
                <button
                  key={s}
                  onClick={() => handleStatusChange(s)}
                  disabled={updating || reportData.status === s}
                  className={`btn py-2 px-3 rounded-lg font-semibold transition text-sm focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-blue-500 ${
                    reportData.status === s
                      ? getStatusColor(s)
                      : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                  aria-label={`Mark as ${s.replace('-', ' ')}`}
                  aria-pressed={reportData.status === s}
                >
                  <span aria-hidden="true">{getStatusEmoji(s)}</span>{' '}
                  {s.replace('-', ' ').charAt(0).toUpperCase() + s.slice(1).replace('-', ' ')}
                </button>
              ))}
            </div>
            <p className="text-xs text-gray-500 mt-2">
              Current Status:{' '}
              <span className="font-semibold">{reportData.status.replace('-', ' ').toUpperCase()}</span>
            </p>
          </section>
        </div>

        {/* Footer */}
        <div className="bg-gray-50 px-6 py-4 border-t flex justify-end gap-3">
          <button
            onClick={onClose}
            className="btn bg-gray-300 hover:bg-gray-400 text-gray-800 px-6 py-2 rounded-lg font-semibold transition focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
