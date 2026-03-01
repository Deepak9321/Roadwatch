/**
 * API Validation Utilities
 * Centralized validation for all API endpoints
 */

export class ValidationError extends Error {
  constructor(message, statusCode = 400, details = null) {
    super(message)
    this.name = 'ValidationError'
    this.statusCode = statusCode
    this.details = details
  }
}

export const validators = {
  /**
   * Validate report creation/update
   */
  validateReport: (data) => {
    const errors = {}

    if (!data.description || typeof data.description !== 'string') {
      errors.description = 'Description is required and must be a string'
    } else if (data.description.trim().length < 10) {
      errors.description = 'Description must be at least 10 characters'
    } else if (data.description.length > 500) {
      errors.description = 'Description cannot exceed 500 characters'
    }

    if (!['low', 'medium', 'high'].includes(data.severity)) {
      errors.severity = 'Severity must be low, medium, or high'
    }

    if (!['open', 'in-progress', 'resolved'].includes(data.status)) {
      errors.status = 'Status must be open, in-progress, or resolved'
    }

    if (data.latitude === undefined || data.latitude === null) {
      errors.latitude = 'Latitude is required'
    } else {
      const lat = parseFloat(data.latitude)
      if (isNaN(lat) || lat < -90 || lat > 90) {
        errors.latitude = 'Latitude must be between -90 and 90'
      }
    }

    if (data.longitude === undefined || data.longitude === null) {
      errors.longitude = 'Longitude is required'
    } else {
      const lng = parseFloat(data.longitude)
      if (isNaN(lng) || lng < -180 || lng > 180) {
        errors.longitude = 'Longitude must be between -180 and 180'
      }
    }

    if (Object.keys(errors).length > 0) {
      throw new ValidationError('Validation failed', 400, errors)
    }

    return true
  },

  /**
   * Validate user registration
   */
  validateRegistration: (data) => {
    const errors = {}

    if (!data.email || typeof data.email !== 'string') {
      errors.email = 'Email is required'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
      errors.email = 'Email is invalid'
    }

    if (!data.password || typeof data.password !== 'string') {
      errors.password = 'Password is required'
    } else if (data.password.length < 8) {
      errors.password = 'Password must be at least 8 characters'
    } else if (!/[A-Z]/.test(data.password)) {
      errors.password = 'Password must contain at least one uppercase letter'
    } else if (!/[a-z]/.test(data.password)) {
      errors.password = 'Password must contain at least one lowercase letter'
    } else if (!/[0-9]/.test(data.password)) {
      errors.password = 'Password must contain at least one number'
    }

    if (!data.name || typeof data.name !== 'string') {
      errors.name = 'Name is required'
    } else if (data.name.trim().length < 2) {
      errors.name = 'Name must be at least 2 characters'
    }

    if (Object.keys(errors).length > 0) {
      throw new ValidationError('Validation failed', 400, errors)
    }

    return true
  },

  /**
   * Validate login credentials
   */
  validateLogin: (data) => {
    const errors = {}

    if (!data.email || typeof data.email !== 'string') {
      errors.email = 'Email is required'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
      errors.email = 'Email is invalid'
    }

    if (!data.password || typeof data.password !== 'string') {
      errors.password = 'Password is required'
    }

    if (Object.keys(errors).length > 0) {
      throw new ValidationError('Validation failed', 400, errors)
    }

    return true
  },

  /**
   * Validate file upload
   */
  validateFileUpload: (file) => {
    const errors = {}

    if (!file) {
      throw new ValidationError('No file provided', 400)
    }

    if (!file.type || !file.type.startsWith('image/')) {
      errors.file = 'Only image files are allowed'
    }

    const maxSize = 5 * 1024 * 1024 // 5MB
    if (file.size > maxSize) {
      errors.file = 'File size must be less than 5MB'
    }

    const allowedMimes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/bmp']
    if (!allowedMimes.includes(file.type)) {
      errors.file = 'File type not supported'
    }

    if (Object.keys(errors).length > 0) {
      throw new ValidationError('File validation failed', 400, errors)
    }

    return true
  },

  /**
   * Validate vote type
   */
  validateVoteType: (voteType) => {
    if (!['upvote', 'downvote'].includes(voteType)) {
      throw new ValidationError('Vote type must be upvote or downvote', 400)
    }
    return true
  },

  /**
   * Validate pagination parameters
   */
  validatePagination: (page = 1, limit = 20) => {
    let p = parseInt(page)
    let l = parseInt(limit)

    if (isNaN(p) || p < 1) p = 1
    if (isNaN(l) || l < 1) l = 20
    if (l > 100) l = 100

    return { page: p, limit: l, skip: (p - 1) * l }
  },

  /**
   * Validate MongoDB ObjectId
   */
  validateObjectId: (id) => {
    if (!id || typeof id !== 'string') {
      throw new ValidationError('Invalid ID format', 400)
    }
    if (!/^[0-9a-f]{24}$/.test(id)) {
      throw new ValidationError('Invalid ID format', 400)
    }
    return true
  },

  /**
   * Sanitize input string
   */
  sanitizeString: (str) => {
    if (typeof str !== 'string') return ''
    return str.trim().replace(/[<>]/g, '')
  },

  /**
   * Sanitize email
   */
  sanitizeEmail: (email) => {
    if (typeof email !== 'string') return ''
    return email.toLowerCase().trim()
  },
}

export default validators
