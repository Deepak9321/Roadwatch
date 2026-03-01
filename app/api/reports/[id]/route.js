import connectDB from '@/lib/mongodb';
import Report from '@/models/Report';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import {
  formatApiResponse,
  formatApiError,
  NotFoundError,
  AuthorizationError,
  ValidationError,
  logError,
} from '@/lib/errorHandler';
import { checkRateLimit } from '@/lib/rateLimit';
import { validators } from '@/lib/validation';
import { cache, cacheKeys } from '@/lib/cache';
import mongoose from 'mongoose';

const jsonHeaders = { 'Content-Type': 'application/json' };

export async function GET(req, { params }) {
  try {
    const ip = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown';
    const rateLimit = checkRateLimit(ip, { maxRequests: 300 });
    if (rateLimit.isLimited) {
      const body = formatApiError(new ValidationError('Too many requests'));
      return new Response(JSON.stringify(body), { status: 429, headers: jsonHeaders });
    }

    await connectDB();
    const { id } = params;

    // Validate MongoDB ObjectId
    if (!mongoose.Types.ObjectId.isValid(id)) {
      const body = formatApiError(new ValidationError('Invalid report ID format'));
      return new Response(JSON.stringify(body), { status: 400, headers: jsonHeaders });
    }

    // Try cache first
    const cacheKey = cacheKeys.report(id);
    const cached = cache.get(cacheKey);
    if (cached) {
      return new Response(JSON.stringify(cached), { status: 200, headers: jsonHeaders });
    }

    const report = await Report.findById(id).populate('userId', 'name email').lean();

    if (!report) {
      const body = formatApiError(new NotFoundError('Report'));
      return new Response(JSON.stringify(body), { status: 404, headers: jsonHeaders });
    }

    const response = formatApiResponse(report, 'Report retrieved successfully');
    cache.set(cacheKey, response, 600); // Cache for 10 minutes

    return new Response(JSON.stringify(response), { status: 200, headers: jsonHeaders });
  } catch (err) {
    logError(err, { route: '/api/reports/[id] GET' });
    const body = formatApiError(err);
    return new Response(JSON.stringify(body), { status: 500, headers: jsonHeaders });
  }
}

export async function PUT(req, { params }) {
  try {
    const ip = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown';
    const rateLimit = checkRateLimit(ip, { maxRequests: 100 });
    if (rateLimit.isLimited) {
      const body = formatApiError(new ValidationError('Too many requests'));
      return new Response(JSON.stringify(body), { status: 429, headers: jsonHeaders });
    }

    await connectDB();
    const session = await getServerSession(authOptions);
    const { id } = params;

    // Authorization check
    if (session?.user?.role !== 'admin') {
      const body = formatApiError(new AuthorizationError('Only admins can update reports'));
      return new Response(JSON.stringify(body), { status: 403, headers: jsonHeaders });
    }

    // Validate MongoDB ObjectId
    if (!mongoose.Types.ObjectId.isValid(id)) {
      const body = formatApiError(new ValidationError('Invalid report ID format'));
      return new Response(JSON.stringify(body), { status: 400, headers: jsonHeaders });
    }

    const bodyText = await req.text();
    let body = {};
    try {
      body = bodyText ? JSON.parse(bodyText) : {};
    } catch (err) {
      const errResponse = formatApiError(new ValidationError('Invalid JSON payload'));
      return new Response(JSON.stringify(errResponse), { status: 400, headers: jsonHeaders });
    }

    const updates = {};

    // Only allow updating specific fields
    const allowedFields = ['severity', 'status', 'description', 'resolvedAt'];

    for (const field of allowedFields) {
      if (field in body) {
        if (field === 'severity' && !validators.severity(body[field])) {
          const errResponse = formatApiError(
            new ValidationError(`Invalid ${field}`, { [field]: `Must be low, medium, or high` })
          );
          return new Response(JSON.stringify(errResponse), { status: 400, headers: jsonHeaders });
        }
        if (field === 'status' && !validators.status(body[field])) {
          const errResponse = formatApiError(
            new ValidationError(`Invalid ${field}`, {
              [field]: `Must be open, in-progress, or resolved`,
            })
          );
          return new Response(JSON.stringify(errResponse), { status: 400, headers: jsonHeaders });
        }
        if (field === 'description' && !validators.description(body[field])) {
          const errResponse = formatApiError(
            new ValidationError(`Invalid ${field}`, { [field]: `Must be 10-500 characters` })
          );
          return new Response(JSON.stringify(errResponse), { status: 400, headers: jsonHeaders });
        }

        updates[field] = body[field];
      }
    }

    const report = await Report.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    }).populate('userId', 'name email');

    if (!report) {
      const errResponse = formatApiError(new NotFoundError('Report'));
      return new Response(JSON.stringify(errResponse), { status: 404, headers: jsonHeaders });
    }

    // Invalidate caches - both specific report and all reports lists
    cache.delete(cacheKeys.report(id));
    cache.invalidatePattern('reports:.*'); // Clear all reports list caches
    cache.invalidatePattern('stats:.*'); // Clear statistics caches

    const response = formatApiResponse(report, 'Report updated successfully');
    return new Response(JSON.stringify(response), { status: 200, headers: jsonHeaders });
  } catch (err) {
    logError(err, { route: '/api/reports/[id] PUT' });
    const body = formatApiError(err);
    return new Response(JSON.stringify(body), { status: 500, headers: jsonHeaders });
  }
}

export async function DELETE(req, { params }) {
  try {
    const ip = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown';
    const rateLimit = checkRateLimit(ip, { maxRequests: 50 });
    if (rateLimit.isLimited) {
      const body = formatApiError(new ValidationError('Too many requests'));
      return new Response(JSON.stringify(body), { status: 429, headers: jsonHeaders });
    }

    await connectDB();
    const session = await getServerSession(authOptions);
    const { id } = params;

    // Authorization check
    if (session?.user?.role !== 'admin') {
      const body = formatApiError(new AuthorizationError('Only admins can delete reports'));
      return new Response(JSON.stringify(body), { status: 403, headers: jsonHeaders });
    }

    // Validate MongoDB ObjectId
    if (!mongoose.Types.ObjectId.isValid(id)) {
      const body = formatApiError(new ValidationError('Invalid report ID format'));
      return new Response(JSON.stringify(body), { status: 400, headers: jsonHeaders });
    }

    const report = await Report.findByIdAndDelete(id);

    if (!report) {
      const body = formatApiError(new NotFoundError('Report'));
      return new Response(JSON.stringify(body), { status: 404, headers: jsonHeaders });
    }

    // Invalidate caches - both specific report and all reports lists
    cache.delete(cacheKeys.report(id));
    cache.invalidatePattern('reports:.*'); // Clear all reports list caches
    cache.invalidatePattern('stats:.*'); // Clear statistics caches

    const response = formatApiResponse(null, 'Report deleted successfully');
    return new Response(JSON.stringify(response), { status: 200, headers: jsonHeaders });
  } catch (err) {
    logError(err, { route: '/api/reports/[id] DELETE' });
    const body = formatApiError(err);
    return new Response(JSON.stringify(body), { status: 500, headers: jsonHeaders });
  }
}
