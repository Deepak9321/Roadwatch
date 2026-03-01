/**
 * Hotspot Analysis Library
 * Intelligently clusters nearby pothole reports into problem zones
 * and calculates impact metrics for community prioritization
 */

/**
 * Calculate distance between two coordinates using Haversine formula
 */
export const calculateDistance = (lat1, lng1, lat2, lng2) => {
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c; // Distance in km
};

/**
 * Cluster nearby reports into hotspots (within 0.5 km radius)
 */
export const createHotspots = (reports) => {
  const hotspots = [];
  const processed = new Set();

  reports.forEach((report, index) => {
    if (processed.has(index)) return;

    const cluster = [report];
    processed.add(index);

    // Find all nearby reports within 0.5 km
    reports.forEach((otherReport, otherIndex) => {
      if (otherIndex <= index || processed.has(otherIndex)) return;

      const distance = calculateDistance(
        report.latitude,
        report.longitude,
        otherReport.latitude,
        otherReport.longitude
      );

      if (distance <= 0.5) {
        cluster.push(otherReport);
        processed.add(otherIndex);
      }
    });

    // Create hotspot from cluster
    const avgLat = cluster.reduce((sum, r) => sum + r.latitude, 0) / cluster.length;
    const avgLng = cluster.reduce((sum, r) => sum + r.longitude, 0) / cluster.length;

    const severityCount = {
      high: cluster.filter((r) => r.severity === 'high').length,
      medium: cluster.filter((r) => r.severity === 'medium').length,
      low: cluster.filter((r) => r.severity === 'low').length,
    };

    const hotspot = {
      id: `hotspot-${hotspots.length}`,
      center: { latitude: avgLat, longitude: avgLng },
      reportCount: cluster.length,
      severity: {
        high: severityCount.high,
        medium: severityCount.medium,
        low: severityCount.low,
      },
      reports: cluster,
      avgVerification: cluster.reduce((sum, r) => {
        if (r.verification?.upvotes && r.verification?.downvotes) {
          const total = r.verification.upvotes + r.verification.downvotes;
          return sum + ((r.verification.upvotes / total) * 100 || 0);
        }
        return sum + 0;
      }, 0) / cluster.length,
      radius: Math.max(...cluster.map((r) => calculateDistance(avgLat, avgLng, r.latitude, r.longitude))) * 1000, // in meters
      impactScore: calculateImpactScore(cluster),
      severity_level: getSeverityLevel(severityCount),
      lastReportDate: new Date(Math.max(...cluster.map((r) => new Date(r.createdAt || Date.now())))),
    };

    hotspots.push(hotspot);
  });

  return hotspots.sort((a, b) => b.impactScore - a.impactScore);
};

/**
 * Calculate overall severity level for a hotspot
 */
const getSeverityLevel = (severityCount) => {
  if (severityCount.high > 0) return 'high';
  if (severityCount.medium > 0) return 'medium';
  return 'low';
};

/**
 * Calculate impact score based on multiple factors
 * Higher score = more critical area
 */
const calculateImpactScore = (cluster) => {
  let score = 0;

  // Factor 1: Number of reports (clustering effect)
  score += cluster.length * 15;

  // Factor 2: Severity distribution (high severity = more impact)
  const highCount = cluster.filter((r) => r.severity === 'high').length;
  const mediumCount = cluster.filter((r) => r.severity === 'medium').length;
  score += highCount * 30 + mediumCount * 15;

  // Factor 3: Community verification (upvotes = legitimacy)
  const verificationScores = cluster.map((r) => {
    if (r.verification?.upvotes !== undefined && r.verification?.downvotes !== undefined) {
      const total = r.verification.upvotes + r.verification.downvotes;
      if (total === 0) return 0;
      return (r.verification.upvotes / total) * 100;
    }
    return 0;
  });
  const avgVerification = verificationScores.reduce((a, b) => a + b, 0) / cluster.length;
  score += Math.min(avgVerification, 50); // Cap at 50 points

  // Factor 4: Recency (recent reports = current problems)
  const reportDates = cluster.map((r) => {
    const date = new Date(r.createdAt || Date.now());
    return isNaN(date.getTime()) ? new Date(Date.now()) : date;
  });
  const newestReport = new Date(Math.max(...reportDates.map((d) => d.getTime())));
  const daysSinceReport = (Date.now() - newestReport.getTime()) / (1000 * 60 * 60 * 24);
  if (daysSinceReport < 1) score += 50; // Very recent
  else if (daysSinceReport < 7) score += 30; // This week
  else if (daysSinceReport < 30) score += 10; // This month

  return Math.round(score);
};

/**
 * Get top critical hotspots
 */
export const getTopHotspots = (hotspots, limit = 10) => {
  return hotspots.slice(0, limit);
};

/**
 * Calculate user credibility score based on verification accuracy
 */
export const calculateCredibilityScore = (userReports = []) => {
  if (userReports.length === 0) return 0;

  const totalReports = userReports.length;
  
  const verificationScores = userReports.map((r) => {
    if (r.verification?.upvotes !== undefined && r.verification?.downvotes !== undefined) {
      const total = r.verification.upvotes + r.verification.downvotes;
      if (total === 0) return 0;
      return (r.verification.upvotes / total) * 100;
    }
    return 0;
  });
  const avgVerification = verificationScores.reduce((a, b) => a + b, 0) / totalReports;

  // Score: 0-100
  // Based on: number of reports + average verification score
  const volumeScore = Math.min(totalReports * 5, 50); // 0-50 based on volume
  const verificationScore = (avgVerification / 100) * 50; // 0-50 based on verification

  return Math.round(volumeScore + verificationScore);
};

/**
 * Get user badge level based on credibility score
 */
export const getUserBadge = (credibilityScore) => {
  if (credibilityScore >= 80) return { level: 'Expert', emoji: '⭐⭐⭐', color: 'gold' };
  if (credibilityScore >= 60) return { level: 'Trusted', emoji: '⭐⭐', color: 'silver' };
  if (credibilityScore >= 40) return { level: 'Contributor', emoji: '⭐', color: 'bronze' };
  if (credibilityScore >= 20) return { level: 'Reporter', emoji: '📍', color: 'blue' };
  return { level: 'Observer', emoji: '👁️', color: 'gray' };
};
