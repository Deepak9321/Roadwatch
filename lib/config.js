/**
 * Environment Configuration Validation
 * Ensures all required environment variables are set correctly
 */

const requiredEnvVars = [
  'MONGODB_URI',
  'NEXTAUTH_URL',
  'NEXTAUTH_SECRET',
]

const optionalEnvVars = [
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET',
  'SENTRY_DSN',
  'GA_TRACKING_ID',
]

const envVarDefaults = {
  PORT: '3000',
  NODE_ENV: 'development',
  LOG_LEVEL: 'info',
  API_TIMEOUT: '30000',
  RATE_LIMIT_WINDOW_MS: '900000',
  RATE_LIMIT_MAX_REQUESTS: '100',
  DEFAULT_CENTER_LAT: '20.5937',
  DEFAULT_CENTER_LNG: '78.9629',
  DEFAULT_ZOOM_LEVEL: '5',
  MAX_IMAGE_SIZE_MB: '5',
  MAX_IMAGES_PER_REPORT: '5',
  ENABLE_HOTSPOT_ANALYSIS: 'true',
  ENABLE_COMMUNITY_VERIFICATION: 'true',
  ENABLE_USER_BADGES: 'true',
  MAINTENANCE_MODE: 'false',
  MONITORING_ENABLED: 'false',
  ANALYTICS_ENABLED: 'false',
}

/**
 * Validate environment configuration
 * Throws an error if required variables are missing
 */
export function validateEnvironment() {
  const missing = []
  const errors = []

  // Check required variables
  for (const envVar of requiredEnvVars) {
    if (!process.env[envVar]) {
      missing.push(envVar)
    }
  }

  // Validate specific formats
  if (process.env.MONGODB_URI && !isValidMongoURI(process.env.MONGODB_URI)) {
    errors.push('MONGODB_URI is not a valid MongoDB connection string')
  }

  if (process.env.NEXTAUTH_URL && !isValidURL(process.env.NEXTAUTH_URL)) {
    errors.push('NEXTAUTH_URL is not a valid URL')
  }

  if (process.env.JWT_EXPIRES_IN && !isValidDuration(process.env.JWT_EXPIRES_IN)) {
    errors.push('JWT_EXPIRES_IN must be a valid duration (e.g., 24h, 7d)')
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables:\n${missing.map((v) => `  - ${v}`).join('\n')}`
    )
  }

  if (errors.length > 0) {
    throw new Error(`Environment validation errors:\n${errors.map((e) => `  - ${e}`).join('\n')}`)
  }

  // Log warnings for optional variables
  if (process.env.NODE_ENV === 'production') {
    const missingOptional = optionalEnvVars.filter((v) => !process.env[v])
    if (missingOptional.length > 0) {
      console.warn(
        `⚠️ Missing optional environment variables in production:\n${missingOptional.map((v) => `  - ${v}`).join('\n')}`
      )
    }
  }

  return true
}

/**
 * Get environment variable with default fallback
 */
export function getEnvVar(key, defaultValue = null) {
  const value = process.env[key] || envVarDefaults[key] || defaultValue
  if (value === undefined) {
    throw new Error(`Environment variable ${key} is not set and has no default`)
  }
  return value
}

/**
 * Get environment variables as config object
 */
export function getConfig() {
  return {
    // Database
    mongodb: {
      uri: process.env.MONGODB_URI,
      name: getEnvVar('DATABASE_NAME', 'roadwatch'),
    },
    // Authentication
    auth: {
      url: process.env.NEXTAUTH_URL,
      secret: process.env.NEXTAUTH_SECRET,
      jwtSecret: getEnvVar('JWT_SECRET', process.env.NEXTAUTH_SECRET),
      jwtExpiresIn: getEnvVar('JWT_EXPIRES_IN', '24h'),
    },
    // Cloudinary
    cloudinary: {
      cloudName: process.env.CLOUDINARY_CLOUD_NAME,
      apiKey: process.env.CLOUDINARY_API_KEY,
      apiSecret: process.env.CLOUDINARY_API_SECRET,
      uploadFolder: getEnvVar('CLOUDINARY_UPLOAD_FOLDER', 'roadwatch'),
    },
    // API
    api: {
      baseUrl: getEnvVar('API_BASE_URL', 'http://localhost:3000/api'),
      timeout: parseInt(getEnvVar('API_TIMEOUT', '30000')),
    },
    // Rate Limiting
    rateLimit: {
      windowMs: parseInt(getEnvVar('RATE_LIMIT_WINDOW_MS', '900000')),
      maxRequests: parseInt(getEnvVar('RATE_LIMIT_MAX_REQUESTS', '100')),
    },
    // Logging
    logging: {
      level: getEnvVar('LOG_LEVEL', 'info'),
      format: getEnvVar('LOG_FORMAT', 'json'),
    },
    // Features
    features: {
      hotspotsAnalysis: getEnvVar('ENABLE_HOTSPOT_ANALYSIS', 'true') === 'true',
      communityVerification: getEnvVar('ENABLE_COMMUNITY_VERIFICATION', 'true') === 'true',
      userBadges: getEnvVar('ENABLE_USER_BADGES', 'true') === 'true',
    },
    // Map
    map: {
      defaultLat: parseFloat(getEnvVar('DEFAULT_CENTER_LAT', '20.5937')),
      defaultLng: parseFloat(getEnvVar('DEFAULT_CENTER_LNG', '78.9629')),
      defaultZoom: parseInt(getEnvVar('DEFAULT_ZOOM_LEVEL', '5')),
      tileLayer: getEnvVar(
        'MAP_TILE_LAYER',
        'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
      ),
      attribution: getEnvVar(
        'MAP_TILE_ATTRIBUTION',
        '&copy; OpenStreetMap contributors'
      ),
    },
    // Security
    security: {
      corsOrigin: getEnvVar('CORS_ORIGIN', 'http://localhost:3000'),
      allowedImageFormats: getEnvVar('ALLOWED_IMAGE_FORMATS', 'jpg,jpeg,png,gif,webp,bmp').split(','),
      maxImageSizeMB: parseInt(getEnvVar('MAX_IMAGE_SIZE_MB', '5')),
      maxImagesPerReport: parseInt(getEnvVar('MAX_IMAGES_PER_REPORT', '5')),
    },
    // General
    node: {
      env: getEnvVar('NODE_ENV', 'development'),
      port: parseInt(getEnvVar('PORT', '3000')),
    },
    // Maintenance
    maintenance: {
      enabled: getEnvVar('MAINTENANCE_MODE', 'false') === 'true',
      message: getEnvVar('MAINTENANCE_MESSAGE', 'System is under maintenance.'),
    },
  }
}

function isValidMongoURI(uri) {
  return uri.startsWith('mongodb://') || uri.startsWith('mongodb+srv://')
}

function isValidURL(url) {
  try {
    new URL(url)
    return true
  } catch {
    return false
  }
}

function isValidDuration(duration) {
  return /^\d+[smhd]$/.test(duration)
}

const exportedConfig = {
  validateEnvironment,
  getEnvVar,
  getConfig,
}

export default exportedConfig
