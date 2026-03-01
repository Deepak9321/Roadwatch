/**
 * Search and filter utilities for reports
 */

/**
 * Build MongoDB query filters
 */
export const buildQueryFilters = (params) => {
  const filters = {};

  // Text search on description
  if (params.search) {
    filters.$text = { $search: params.search };
  }

  // Severity filter
  if (params.severity && ['low', 'medium', 'high'].includes(params.severity)) {
    filters.severity = params.severity;
  }

  // Status filter
  if (params.status && ['open', 'in-progress', 'resolved'].includes(params.status)) {
    filters.status = params.status;
  }

  // Date range filter
  if (params.startDate || params.endDate) {
    filters.createdAt = {};

    if (params.startDate) {
      const start = new Date(params.startDate);
      if (!isNaN(start.getTime())) {
        filters.createdAt.$gte = start;
      }
    }

    if (params.endDate) {
      const end = new Date(params.endDate);
      if (!isNaN(end.getTime())) {
        // Include entire end date
        end.setHours(23, 59, 59, 999);
        filters.createdAt.$lte = end;
      }
    }
  }

  // Geographic proximity filter
  if (params.latitude && params.longitude && params.radius) {
    const lat = parseFloat(params.latitude);
    const lng = parseFloat(params.longitude);
    const radius = parseFloat(params.radius);

    if (!isNaN(lat) && !isNaN(lng) && !isNaN(radius) && radius > 0) {
      filters.location = {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [lng, lat],
          },
          $maxDistance: radius * 1000, // Convert km to meters
        },
      };
    }
  }

  // User filter
  if (params.userId) {
    filters.userId = params.userId;
  }

  return filters;
};

/**
 * Build sort options
 */
export const buildSortOptions = (sortBy = 'newest') => {
  const sortMap = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    severity: { severity: -1, createdAt: -1 },
    votes: { votes: -1, createdAt: -1 },
    recent_updates: { updatedAt: -1 },
  };

  return sortMap[sortBy] || sortMap.newest;
};

/**
 * Validate pagination parameters
 */
export const validatePagination = (page = 1, limit = 10) => {
  let p = parseInt(page);
  let l = parseInt(limit);

  // Validate page
  p = isNaN(p) || p < 1 ? 1 : p;

  // Validate limit
  l = isNaN(l) || l < 1 ? 10 : l;
  l = l > 100 ? 100 : l; // Max 100 per page

  const skip = (p - 1) * l;

  return { page: p, limit: l, skip };
};

/**
 * Search reports with full-text search
 */
export const searchReports = async (Report, query, limit = 20) => {
  if (!query || query.trim().length === 0) {
    return [];
  }

  const sanitizedQuery = query.trim().slice(0, 100);

  const results = await Report.find(
    { $text: { $search: sanitizedQuery } },
    { score: { $meta: 'textScore' } }
  )
    .sort({ score: { $meta: 'textScore' } })
    .limit(limit)
    .lean();

  return results;
};

/**
 * Get reports within geographic bounds (bounding box)
 */
export const getReportsInBounds = async (Report, bounds) => {
  const { north, south, east, west } = bounds;

  if (!north || !south || !east || !west) {
    return [];
  }

  const reports = await Report.find({
    latitude: { $gte: south, $lte: north },
    longitude: { $gte: west, $lte: east },
  }).lean();

  return reports;
};

/**
 * Get statistics for reports
 */
export const getReportStatistics = async (Report, filters = {}) => {
  const stats = await Report.aggregate([
    { $match: filters },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        byStatus: {
          $push: {
            status: '$status',
            count: 1,
          },
        },
        bySeverity: {
          $push: {
            severity: '$severity',
            count: 1,
          },
        },
        totalVotes: { $sum: '$votes' },
        totalViews: { $sum: '$views' },
        avgSeverity: {
          $avg: {
            $cond: [
              { $eq: ['$severity', 'low'] },
              1,
              { $cond: [{ $eq: ['$severity', 'medium'] }, 2, 3] },
            ],
          },
        },
      },
    },
  ]);

  if (stats.length === 0) {
    return {
      total: 0,
      byStatus: { open: 0, 'in-progress': 0, resolved: 0 },
      bySeverity: { low: 0, medium: 0, high: 0 },
      totalVotes: 0,
      totalViews: 0,
    };
  }

  return stats[0];
};

const searchUtils = {
  buildQueryFilters,
  buildSortOptions,
  validatePagination,
  searchReports,
  getReportsInBounds,
  getReportStatistics,
};

export default searchUtils;
