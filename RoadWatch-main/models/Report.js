import mongoose from 'mongoose';

const reportSchema = new mongoose.Schema(
  {
    description: {
      type: String,
      required: [true, 'Please provide a description'],
      trim: true,
      maxlength: [500, 'Description cannot be more than 500 characters'],
    },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium',
    },
    status: {
      type: String,
      enum: ['open', 'in-progress', 'resolved'],
      default: 'open',
    },
    latitude: {
      type: Number,
      required: [true, 'Please provide latitude'],
    },
    longitude: {
      type: Number,
      required: [true, 'Please provide longitude'],
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: true,
      },
    },
    votes: {
      type: Number,
      default: 0,
    },
    verification: {
      upvotes: {
        type: Number,
        default: 0,
      },
      downvotes: {
        type: Number,
        default: 0,
      },
      verifiers: [
        {
          userId: mongoose.Schema.Types.ObjectId,
          voteType: {
            type: String,
            enum: ['upvote', 'downvote'],
          },
          votedAt: {
            type: Date,
            default: Date.now,
          },
        },
      ],
    },
    views: {
      type: Number,
      default: 0,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    userName: {
      type: String,
      default: 'Anonymous',
    },
    images: [
      {
        url: String,
        caption: String,
        uploadedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Create text index for search functionality
reportSchema.index({ description: 'text', userName: 'text' });

// Create geospatial index for location-based queries
reportSchema.index({ location: '2dsphere' });

// Create indexes for common queries
reportSchema.index({ status: 1, createdAt: -1 });
reportSchema.index({ severity: 1, createdAt: -1 });
reportSchema.index({ userId: 1, createdAt: -1 });

// Additional performance indexes
reportSchema.index({ severity: 1, status: 1, createdAt: -1 }); // Compound index for filtering
reportSchema.index({ status: 1, severity: 1 }); // Quick status + severity lookup
reportSchema.index({ updatedAt: -1 }); // Recent updates
reportSchema.index({ userId: 1, status: 1 }); // User's reports by status
reportSchema.index({ createdAt: -1 }); // Latest reports
reportSchema.index({ votes: -1, createdAt: -1 }); // Popular reports

// Enable compression for string fields
reportSchema.set('selectPopulatedPaths', false);

export default mongoose.models.Report || mongoose.model('Report', reportSchema);
