import connectDB from '@/lib/mongodb';
import Report from '@/models/Report';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { formatApiResponse, formatApiError, ValidationError, logError } from '@/lib/errorHandler';
import { checkRateLimit } from '@/lib/rateLimit';
import { validators } from '@/lib/validation';
import {
  buildQueryFilters,
  buildSortOptions,
  validatePagination,
  getReportStatistics,
} from '@/lib/search';
import { cache, cacheKeys } from '@/lib/cache';

const jsonHeaders = {
  'Content-Type': 'application/json',
  'Cache-Control': 'public, max-age=60, s-maxage=300',
  'X-Content-Type-Options': 'nosniff',
};

// Enhanced response headers with proper caching
const getHeaders = (cacheControl = 'public, max-age=60, s-maxage=300') => ({
  'Content-Type': 'application/json',
  'Cache-Control': cacheControl,
  'X-Content-Type-Options': 'nosniff',
  // Note: Do NOT set Content-Encoding header - Next.js handles compression automatically
});

/**
 * Minimize response by selecting only needed fields
 */
const minimizeReport = (report) => ({
  _id: report._id,
  description: report.description,
  severity: report.severity,
  status: report.status,
  latitude: report.latitude,
  longitude: report.longitude,
  createdAt: report.createdAt,
  votes: report.votes,
  userName: report.userName,
  images: report.images?.length || 0,
});

export async function GET(req) {
  try {
    // Basic rate limiting via IP header
    const ip = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown';
    const rateLimit = checkRateLimit(ip, { maxRequests: 300 }); // Increased limit
    if (rateLimit.isLimited) {
      const body = formatApiError(new ValidationError('Too many requests'));
      return new Response(JSON.stringify(body), { status: 429, headers: getHeaders() });
    }

    await connectDB();

    // Extract query parameters
    const url = new URL(req.url);
    const searchParams = url.searchParams;

    const search = searchParams.get('search');
    const severity = searchParams.get('severity');
    const status = searchParams.get('status');
    const sortBy = searchParams.get('sort') || 'newest';
    const page = searchParams.get('page') || 1;
    const limit = searchParams.get('limit') || 20;
    const stats = searchParams.get('stats') === 'true';
    const minimal = searchParams.get('minimal') === 'true'; // New minimal response option

    // Validate pagination
    const { page: p, limit: l, skip } = validatePagination(page, limit);

    // Build cache key
    const cacheKey = cacheKeys.reports(l, skip, { search, severity, status, sortBy, minimal });

    // Try to get from cache
    const cached = cache.get(cacheKey);
    if (cached) {
      return new Response(JSON.stringify(cached), { status: 200, headers: getHeaders() });
    }

    // Build filters
    const filters = buildQueryFilters({
      search,
      severity,
      status,
    });

    // Build sort options
    const sort = buildSortOptions(sortBy);

    // Query with select to reduce payload size
    let query = Report.find(filters)
      .sort(sort)
      .skip(skip)
      .limit(l)
      .select(minimal ? '-images' : null); // Exclude images if minimal, but keep description

    query = query.populate('userId', 'name email').lean();

    const [reports, total] = await Promise.all([query, Report.countDocuments(filters)]);

    // Minimize response if requested
    const reportData = minimal ? reports.map(minimizeReport) : reports;

    // Get statistics if requested
    let statistics = null;
    if (stats) {
      statistics = await getReportStatistics(Report, filters);
    }

    const response = formatApiResponse(
      {
        reports: reportData,
        pagination: {
          total,
          page: p,
          limit: l,
          pages: Math.ceil(total / l),
          hasNext: p * l < total,
          hasPrev: p > 1,
        },
        statistics,
        cached: false,
      },
      'Reports retrieved successfully'
    );

    // Cache with longer TTL for minimal responses
    const cacheTTL = minimal ? 30 : 60; // Reduced from 600/300 to ensure fresh data
    cache.set(cacheKey, response, cacheTTL);

    return new Response(JSON.stringify(response), { status: 200, headers: getHeaders() });
  } catch (err) {
    logError(err, { route: '/api/reports GET' });
    const body = formatApiError(err);
    return new Response(JSON.stringify(body), { status: 500, headers: getHeaders() });
  }
}

export async function POST(req) {
  try {
    const ip = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown';
    const rateLimit = checkRateLimit(ip, { maxRequests: 50 });
    if (rateLimit.isLimited) {
      const body = formatApiError(new ValidationError('Too many requests'));
      return new Response(JSON.stringify(body), { status: 429, headers: jsonHeaders });
    }

    await connectDB();
    const session = await getServerSession(authOptions);

    const bodyText = await req.text();
    let payload = {};
    try {
      payload = bodyText ? JSON.parse(bodyText) : {};
    } catch (err) {
      const body = formatApiError(new ValidationError('Invalid JSON payload'));
      return new Response(JSON.stringify(body), { status: 400, headers: jsonHeaders });
    }

    const { description, severity, latitude, longitude, images } = payload;

    // Validate required fields
    if (!validators.description(description)) {
      const err = new ValidationError('Invalid description', {
        description: 'Must be 10-500 characters',
      });
      return new Response(JSON.stringify(formatApiError(err)), {
        status: 400,
        headers: jsonHeaders,
      });
    }

    if (!validators.coordinates(latitude, longitude)) {
      const err = new ValidationError('Invalid coordinates', {
        latitude: 'Must be between -90 and 90',
        longitude: 'Must be between -180 and 180',
      });
      return new Response(JSON.stringify(formatApiError(err)), {
        status: 400,
        headers: jsonHeaders,
      });
    }

    if (severity && !validators.severity(severity)) {
      const err = new ValidationError('Invalid severity', {
        severity: 'Must be low, medium, or high',
      });
      return new Response(JSON.stringify(formatApiError(err)), {
        status: 400,
        headers: jsonHeaders,
      });
    }

    // Create report
    const report = await Report.create({
      description: description.trim(),
      severity: severity || 'medium',
      latitude: parseFloat(latitude),
      longitude: parseFloat(longitude),
      location: {
        type: 'Point',
        coordinates: [parseFloat(longitude), parseFloat(latitude)],
      },
      userId: session?.user?.id || null,
      userName: session?.user?.name || 'Anonymous',
      images: images || [],
    });

    // Report created successfully (no console log in production)

    // Clear ALL cache to ensure fresh data is fetched
    try {
      cache.clear();
    } catch (err) {
      logError(err, { route: '/api/reports POST - cache clear' });
    }

    const responseBody = formatApiResponse(report, 'Report created successfully', 201);
    return new Response(JSON.stringify(responseBody), { status: 201, headers: jsonHeaders });
  } catch (err) {
    logError(err, { route: '/api/reports POST' });
    const body = formatApiError(err);
    return new Response(JSON.stringify(body), { status: 500, headers: jsonHeaders });
  }
}
