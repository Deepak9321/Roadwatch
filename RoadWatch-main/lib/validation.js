/**
 * Centralized validation utilities for RoadWatch
 */

export const validators = {
  /**
   * Validate email format
   */
  email: (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  },

  /**
   * Validate password strength
   * - Minimum 8 characters
   * - At least one uppercase letter
   * - At least one lowercase letter
   * - At least one number
   */
  password: (password) => {
    if (password.length < 8) return false;
    if (!/[A-Z]/.test(password)) return false;
    if (!/[a-z]/.test(password)) return false;
    if (!/[0-9]/.test(password)) return false;
    return true;
  },

  /**
   * Validate report description
   */
  description: (description) => {
    if (!description || typeof description !== 'string') return false;
    const trimmed = description.trim();
    if (trimmed.length < 10) return false;
    if (trimmed.length > 500) return false;
    return true;
  },

  /**
   * Validate severity level
   */
  severity: (severity) => {
    return ['low', 'medium', 'high'].includes(severity);
  },

  /**
   * Validate geographic coordinates
   */
  coordinates: (latitude, longitude) => {
    const lat = parseFloat(latitude);
    const lng = parseFloat(longitude);

    if (isNaN(lat) || isNaN(lng)) return false;
    if (lat < -90 || lat > 90) return false;
    if (lng < -180 || lng > 180) return false;

    return true;
  },

  /**
   * Validate status value
   */
  status: (status) => {
    return ['open', 'in-progress', 'resolved'].includes(status);
  },

  /**
   * Validate image file
   */
  imageFile: (file) => {
    const maxSize = 5 * 1024 * 1024; // 5MB
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

    if (!file) return false;
    if (file.size > maxSize) return false;
    if (!allowedTypes.includes(file.type)) return false;

    return true;
  },
};

/**
 * Sanitize user input to prevent XSS
 */
export const sanitizeInput = (input) => {
  if (typeof input !== 'string') return input;
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
};

/**
 * Validate request payload
 */
export const validatePayload = (data, schema) => {
  const errors = {};

  for (const [key, validator] of Object.entries(schema)) {
    if (!validator(data[key])) {
      errors[key] = `Invalid ${key}`;
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
};
