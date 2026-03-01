import connectDB from '@/lib/mongodb';
import Report from '@/models/Report';
import { formatApiResponse, formatApiError, ValidationError, logError } from '@/lib/errorHandler';
import { checkRateLimit } from '@/lib/rateLimit';

const headers = {
  'Content-Type': 'application/json',
  'Cache-Control': 'no-cache',
};

export async function POST(req, { params }) {
  try {
    const { id } = params;
    const { voteType } = await req.json();

    if (!['upvote', 'downvote'].includes(voteType)) {
      return new Response(
        JSON.stringify(formatApiError(new ValidationError('Invalid vote type'))),
        { status: 400, headers }
      );
    }

    // Rate limiting
    const ip = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown';
    const rateLimit = checkRateLimit(ip, { maxRequests: 100 });
    if (rateLimit.isLimited) {
      return new Response(
        JSON.stringify(formatApiError(new ValidationError('Too many requests'))),
        { status: 429, headers }
      );
    }

    await connectDB();

    const report = await Report.findById(id);
    if (!report) {
      return new Response(
        JSON.stringify(formatApiError(new ValidationError('Report not found'))),
        { status: 404, headers }
      );
    }

    // Initialize verification object if it doesn't exist
    if (!report.verification) {
      report.verification = {
        upvotes: 0,
        downvotes: 0,
        verifiers: [],
      };
    }

    // For demo purposes, we'll use IP as user identifier
    const voterId = ip;

    // Check if user already voted
    const existingVote = report.verification.verifiers.find((v) => v.userId === voterId);

    if (existingVote) {
      // Remove previous vote
      if (existingVote.voteType === 'upvote') {
        report.verification.upvotes = Math.max(0, report.verification.upvotes - 1);
      } else {
        report.verification.downvotes = Math.max(0, report.verification.downvotes - 1);
      }
      // If same vote, remove it; otherwise, apply new vote
      if (existingVote.voteType === voteType) {
        report.verification.verifiers = report.verification.verifiers.filter((v) => v.userId !== voterId);
      } else {
        existingVote.voteType = voteType;
        existingVote.votedAt = new Date();
        if (voteType === 'upvote') {
          report.verification.upvotes += 1;
        } else {
          report.verification.downvotes += 1;
        }
      }
    } else {
      // Add new vote
      report.verification.verifiers.push({
        userId: voterId,
        voteType,
        votedAt: new Date(),
      });
      if (voteType === 'upvote') {
        report.verification.upvotes += 1;
      } else {
        report.verification.downvotes += 1;
      }
    }

    // Calculate verification percentage
    const totalVotes = report.verification.upvotes + report.verification.downvotes;
    const verificationPercentage =
      totalVotes > 0 ? Math.round((report.verification.upvotes / totalVotes) * 100) : 0;

    await report.save();

    return new Response(
      JSON.stringify(
        formatApiResponse(
          {
            reportId: report._id,
            verification: {
              upvotes: report.verification.upvotes,
              downvotes: report.verification.downvotes,
              percentage: verificationPercentage,
              totalVotes,
            },
            userVote: existingVote?.voteType || voteType,
          },
          'Vote recorded successfully'
        )
      ),
      { status: 200, headers }
    );
  } catch (err) {
    logError(err, { route: '/api/reports/[id]/verify POST' });
    return new Response(JSON.stringify(formatApiError(err)), { status: 500, headers });
  }
}
