# RoadWatch - Pothole Reporting System

A lightweight, production-ready web application for reporting and tracking potholes in your community. Built with Next.js, MongoDB, and Leaflet.

## Features

✅ **User Authentication** - Secure registration and login with password hashing  
✅ **Report Potholes** - Submit reports with location (map click or GPS), severity level, and images  
✅ **Image Upload** - Cloudinary integration for reliable image hosting  
✅ **Interactive Map** - Leaflet-based map with pothole markers and location visualization  
✅ **Admin Dashboard** - Manage reports, update status, filter by severity, and moderate content  
✅ **Search & Filter** - Find reports by location, status, and severity  
✅ **Responsive Design** - Mobile-friendly interface with Tailwind CSS  
✅ **Rate Limiting** - API protection against abuse  
✅ **Caching** - Redis-compatible caching for performance  
✅ **Geocoding** - OpenStreetMap Nominatim for address lookup  

## Tech Stack

- **Frontend**: Next.js 14, React 18, Leaflet, Tailwind CSS
- **Backend**: Next.js API Routes, Node.js
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: NextAuth.js with JWT strategy
- **File Storage**: Cloudinary
- **Geocoding**: OpenStreetMap Nominatim API

## Prerequisites

- Node.js 18+ and npm
- MongoDB Atlas account or local MongoDB instance
- Cloudinary account for image hosting
- Vercel account for deployment (optional)

## Local Setup

### 1. Clone and Install

```bash
git clone <repository-url>
cd RoadWatch
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your credentials:

```bash
cp .env.example .env.local
```

Required variables:

```env
# MongoDB (Atlas or local)
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/roadwatch?retryWrites=true&w=majority

# NextAuth secret (generate random string)
NEXTAUTH_SECRET=your-super-secret-random-string

# Cloudinary (sign up at cloudinary.com)
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret
CLOUDINARY_UPLOAD_FOLDER=roadwatch
```

Generate a secure `NEXTAUTH_SECRET`:
```bash
openssl rand -base64 32
```

### 3. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Production Build

### Build for Deployment

```bash
npm run build
npm start
```

The production build creates an optimized `.next` directory ready for deployment.

## Deployment to Vercel

### 1. Push to GitHub

```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin <github-repo-url>
git push -u origin main
```

### 2. Deploy on Vercel

1. Go to [vercel.com](https://vercel.com) and sign in with GitHub
2. Click "Add New..." → "Project"
3. Select your repository
4. Configure environment variables:
   - Go to Settings → Environment Variables
   - Add all variables from `.env.local`
5. Click "Deploy"

Vercel will automatically:
- Detect Next.js configuration
- Run `npm install` and `npm run build`
- Deploy the `.next` build artifacts
- Set up serverless functions for API routes

### 3. Custom Domain (Optional)

1. In Vercel project settings → Domains
2. Add your custom domain and follow DNS configuration steps

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/[...nextauth]` - NextAuth.js endpoints

### Reports
- `GET /api/reports` - List all reports (with pagination, filters, search)
- `POST /api/reports` - Create new report
- `GET /api/reports/[id]` - Get specific report
- `PUT /api/reports/[id]` - Update report (admin only)
- `DELETE /api/reports/[id]` - Delete report (admin only)

### Upload
- `POST /api/upload` - Upload images to Cloudinary

## Admin Features

### Access Admin Dashboard
1. Create an admin account in MongoDB:
```javascript
// Using MongoDB shell or Atlas UI
db.users.updateOne(
  { email: "admin@example.com" },
  { $set: { role: "admin" } }
)
```

2. Login at `/login` and navigate to `/admin`

### Admin Capabilities
- View all reports on map or list view
- Filter by severity (low, medium, high)
- Filter by status (open, in-progress, resolved)
- Update report severity and status
- Delete reports
- View report details and images
- Export data (can be added)

## Performance Optimizations

- **Image Optimization**: Next.js Image component with AVIF/WebP formats
- **Caching Strategy**: 10-60 minute cache for API responses
- **Database Indexes**: Optimized indexes for queries and geospatial search
- **Minification**: SWC compiler for production builds
- **Code Splitting**: Automatic route-based code splitting
- **API Compression**: gzip compression for API responses

## Security Features

- **Password Hashing**: bcryptjs with salt rounds
- **JWT Sessions**: NextAuth.js with secure token strategy
- **CSRF Protection**: Built-in CSRF defense
- **Rate Limiting**: Per-IP rate limits on auth and report endpoints
- **Input Validation**: Server-side validation for all inputs
- **SQL Injection**: Protected by Mongoose ODM
- **XSS Protection**: Next.js built-in XSS defense
- **Security Headers**: Custom security headers in `next.config.js`
  - Content-Security-Policy
  - X-Frame-Options
  - X-Content-Type-Options
  - Strict-Transport-Security

## Database Models

### User
```javascript
{
  _id: ObjectId,
  email: String (unique, lowercase),
  name: String,
  password: String (hashed),
  role: 'user' | 'admin',
  createdAt: Date,
  updatedAt: Date
}
```

### Report
```javascript
{
  _id: ObjectId,
  description: String (10-500 chars),
  severity: 'low' | 'medium' | 'high',
  status: 'open' | 'in-progress' | 'resolved',
  latitude: Number,
  longitude: Number,
  location: GeoJSON Point,
  votes: Number,
  views: Number,
  images: Array<{url, caption, uploadedAt}>,
  userId: ObjectId (ref: User),
  userName: String,
  createdAt: Date,
  resolvedAt: Date (nullable),
  updatedAt: Date
}
```

## Testing

### Run Linter
```bash
npm run lint
```

### Fix Linting Issues
```bash
npm run lint:fix
```

### Format Code
```bash
npm run format
```

## Troubleshooting

### Database Connection Issues
- Verify MongoDB URI in `.env.local`
- Check MongoDB Atlas IP whitelist includes your IP
- Ensure network connectivity

### Image Upload Fails
- Verify Cloudinary credentials
- Check CLOUDINARY_UPLOAD_FOLDER setting
- Confirm file size < 5MB
- Ensure image format is JPEG, PNG, GIF, WebP, or BMP

### Map Not Loading
- Verify Leaflet CSS is loaded in layout
- Check browser console for JavaScript errors
- Ensure map container has defined width/height

### Admin Access Denied
- Verify user role is "admin" in MongoDB
- Restart application after role change
- Check NextAuth session is valid

## Environment-Specific Settings

### Development
```env
NODE_ENV=development
ANALYZE=false  # Set to 'true' to analyze bundle size
```

### Production
```env
NODE_ENV=production
productionBrowserSourceMaps=false  # Disable source maps
```

## Performance Metrics

Build output for reference:
```
Route Size            First Load JS
/ (home)              620 B    ~98 kB
/map                  3.48 kB  ~100 kB
/dashboard            8.58 kB  ~136 kB
/login                1.21 kB  ~107 kB
/register             2.09 kB  ~119 kB
/admin                5.05 kB  ~102 kB
API routes            0 B      ~0 B (Serverless)
```

## Contributing

1. Create a feature branch: `git checkout -b feature/your-feature`
2. Make your changes and test locally
3. Commit: `git commit -am 'Add feature'`
4. Push: `git push origin feature/your-feature`
5. Create a Pull Request

## License

MIT License - See LICENSE file for details

## Support

For issues, questions, or suggestions:
- Open an issue on GitHub
- Contact: support@roadwatch.local
- Documentation: https://roadwatch-docs.local

## Roadmap

- [ ] Email notifications for admins
- [ ] Offline mode with service workers
- [ ] Advanced analytics dashboard
- [ ] Multi-language support
- [ ] Mobile app (React Native)
- [ ] Telegram bot integration
- [ ] Export reports as PDF
- [ ] Photo gallery with before/after
