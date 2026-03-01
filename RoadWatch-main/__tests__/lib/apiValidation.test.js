/**
 * API Validation Tests
 */

import { ValidationError, validators } from '@/lib/apiValidation'

describe('API Validation Utilities', () => {
  describe('validateReport', () => {
    const validReport = {
      description: 'This is a valid pothole report',
      severity: 'high',
      status: 'open',
      latitude: 40.7128,
      longitude: -74.006,
    }

    it('should accept valid report data', () => {
      expect(() => validators.validateReport(validReport)).not.toThrow()
    })

    it('should reject missing description', () => {
      const invalid = { ...validReport, description: undefined }
      expect(() => validators.validateReport(invalid)).toThrow(ValidationError)
    })

    it('should reject description under 10 characters', () => {
      const invalid = { ...validReport, description: 'Short' }
      expect(() => validators.validateReport(invalid)).toThrow(ValidationError)
    })

    it('should reject description over 500 characters', () => {
      const invalid = {
        ...validReport,
        description: 'a'.repeat(501),
      }
      expect(() => validators.validateReport(invalid)).toThrow(ValidationError)
    })

    it('should reject invalid severity', () => {
      const invalid = { ...validReport, severity: 'critical' }
      expect(() => validators.validateReport(invalid)).toThrow(ValidationError)
    })

    it('should reject invalid status', () => {
      const invalid = { ...validReport, status: 'pending' }
      expect(() => validators.validateReport(invalid)).toThrow(ValidationError)
    })

    it('should reject invalid latitude', () => {
      const invalid = { ...validReport, latitude: 95 }
      expect(() => validators.validateReport(invalid)).toThrow(ValidationError)
    })

    it('should reject invalid longitude', () => {
      const invalid = { ...validReport, longitude: 185 }
      expect(() => validators.validateReport(invalid)).toThrow(ValidationError)
    })
  })

  describe('validateRegistration', () => {
    const validReg = {
      email: 'user@example.com',
      password: 'SecurePass123',
      name: 'John Doe',
    }

    it('should accept valid registration data', () => {
      expect(() => validators.validateRegistration(validReg)).not.toThrow()
    })

    it('should reject invalid email', () => {
      const invalid = { ...validReg, email: 'invalid-email' }
      expect(() => validators.validateRegistration(invalid)).toThrow(ValidationError)
    })

    it('should reject password under 8 characters', () => {
      const invalid = { ...validReg, password: 'Short1' }
      expect(() => validators.validateRegistration(invalid)).toThrow(ValidationError)
    })

    it('should reject password without uppercase', () => {
      const invalid = { ...validReg, password: 'lowercase123' }
      expect(() => validators.validateRegistration(invalid)).toThrow(ValidationError)
    })

    it('should reject password without lowercase', () => {
      const invalid = { ...validReg, password: 'UPPERCASE123' }
      expect(() => validators.validateRegistration(invalid)).toThrow(ValidationError)
    })

    it('should reject password without number', () => {
      const invalid = { ...validReg, password: 'NoNumbers' }
      expect(() => validators.validateRegistration(invalid)).toThrow(ValidationError)
    })

    it('should reject short name', () => {
      const invalid = { ...validReg, name: 'J' }
      expect(() => validators.validateRegistration(invalid)).toThrow(ValidationError)
    })
  })

  describe('validateLogin', () => {
    const validLogin = {
      email: 'user@example.com',
      password: 'password123',
    }

    it('should accept valid login data', () => {
      expect(() => validators.validateLogin(validLogin)).not.toThrow()
    })

    it('should reject missing email', () => {
      const invalid = { ...validLogin, email: undefined }
      expect(() => validators.validateLogin(invalid)).toThrow(ValidationError)
    })

    it('should reject invalid email format', () => {
      const invalid = { ...validLogin, email: 'not-an-email' }
      expect(() => validators.validateLogin(invalid)).toThrow(ValidationError)
    })

    it('should reject missing password', () => {
      const invalid = { ...validLogin, password: undefined }
      expect(() => validators.validateLogin(invalid)).toThrow(ValidationError)
    })
  })

  describe('validatePagination', () => {
    it('should accept valid pagination params', () => {
      const result = validators.validatePagination(1, 20)
      expect(result.page).toBe(1)
      expect(result.limit).toBe(20)
      expect(result.skip).toBe(0)
    })

    it('should default to page 1 if invalid', () => {
      const result = validators.validatePagination(-1, 20)
      expect(result.page).toBe(1)
    })

    it('should default to limit 20 if invalid', () => {
      const result = validators.validatePagination(1, -5)
      expect(result.limit).toBe(20)
    })

    it('should cap limit at 100', () => {
      const result = validators.validatePagination(1, 500)
      expect(result.limit).toBe(100)
    })

    it('should calculate skip correctly', () => {
      const result = validators.validatePagination(3, 10)
      expect(result.skip).toBe(20)
    })
  })

  describe('validateObjectId', () => {
    it('should accept valid ObjectId', () => {
      expect(() => validators.validateObjectId('507f1f77bcf86cd799439011')).not.toThrow()
    })

    it('should reject invalid ObjectId', () => {
      expect(() => validators.validateObjectId('invalid-id')).toThrow(ValidationError)
    })

    it('should reject non-string', () => {
      expect(() => validators.validateObjectId(123)).toThrow(ValidationError)
    })
  })

  describe('sanitizeString', () => {
    it('should trim whitespace', () => {
      const result = validators.sanitizeString('  hello  ')
      expect(result).toBe('hello')
    })

    it('should remove angle brackets', () => {
      const result = validators.sanitizeString('<script>alert("xss")</script>')
      expect(result).not.toContain('<')
      expect(result).not.toContain('>')
    })

    it('should handle non-string input', () => {
      const result = validators.sanitizeString(123)
      expect(result).toBe('')
    })
  })

  describe('sanitizeEmail', () => {
    it('should lowercase email', () => {
      const result = validators.sanitizeEmail('User@Example.COM')
      expect(result).toBe('user@example.com')
    })

    it('should trim whitespace', () => {
      const result = validators.sanitizeEmail('  user@example.com  ')
      expect(result).toBe('user@example.com')
    })

    it('should handle non-string input', () => {
      const result = validators.sanitizeEmail(123)
      expect(result).toBe('')
    })
  })

  describe('validateVoteType', () => {
    it('should accept upvote', () => {
      expect(() => validators.validateVoteType('upvote')).not.toThrow()
    })

    it('should accept downvote', () => {
      expect(() => validators.validateVoteType('downvote')).not.toThrow()
    })

    it('should reject invalid vote type', () => {
      expect(() => validators.validateVoteType('neutralvote')).toThrow(ValidationError)
    })
  })
})
