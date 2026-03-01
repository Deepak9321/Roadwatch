/**
 * Test utilities for API endpoint testing
 * Provides helpers for making API calls, mocking requests, and validating responses
 */

export class APITestHelper {
  constructor(baseUrl = 'http://localhost:3000') {
    this.baseUrl = baseUrl
    this.defaultHeaders = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    }
  }

  /**
   * Make a GET request
   */
  async get(endpoint, options = {}) {
    return this.request('GET', endpoint, null, options)
  }

  /**
   * Make a POST request
   */
  async post(endpoint, data, options = {}) {
    return this.request('POST', endpoint, data, options)
  }

  /**
   * Make a PUT request
   */
  async put(endpoint, data, options = {}) {
    return this.request('PUT', endpoint, data, options)
  }

  /**
   * Make a DELETE request
   */
  async delete(endpoint, options = {}) {
    return this.request('DELETE', endpoint, null, options)
  }

  /**
   * Make a generic HTTP request
   */
  async request(method, endpoint, data = null, options = {}) {
    const url = `${this.baseUrl}${endpoint}`
    const headers = { ...this.defaultHeaders, ...options.headers }

    const config = {
      method,
      headers,
      ...options,
    }

    if (data) {
      config.body = JSON.stringify(data)
    }

    const response = await fetch(url, config)
    const responseData = await response.json().catch(() => null)

    return {
      status: response.status,
      ok: response.ok,
      headers: response.headers,
      data: responseData,
      text: await response.text().catch(() => null),
    }
  }

  /**
   * Assert response status
   */
  assertStatus(response, expectedStatus, message = '') {
    if (response.status !== expectedStatus) {
      throw new Error(
        `${message || 'Status assertion failed'}: expected ${expectedStatus}, got ${response.status}`
      )
    }
  }

  /**
   * Assert response success
   */
  assertSuccess(response, message = '') {
    if (!response.ok) {
      throw new Error(
        `${message || 'Response not successful'}: ${response.status} - ${JSON.stringify(response.data)}`
      )
    }
  }

  /**
   * Assert response has expected field
   */
  assertHasField(response, fieldPath, message = '') {
    const value = this.getFieldValue(response.data, fieldPath)
    if (value === undefined) {
      throw new Error(`${message || 'Field assertion failed'}: ${fieldPath} not found`)
    }
    return value
  }

  /**
   * Assert response field matches value
   */
  assertFieldValue(response, fieldPath, expectedValue, message = '') {
    const value = this.getFieldValue(response.data, fieldPath)
    if (value !== expectedValue) {
      throw new Error(
        `${message || 'Field value assertion failed'}: ${fieldPath} = ${value}, expected ${expectedValue}`
      )
    }
  }

  /**
   * Get nested field value from object
   */
  getFieldValue(obj, fieldPath) {
    return fieldPath.split('.').reduce((current, key) => current?.[key], obj)
  }
}

/**
 * Mock request object for testing
 */
export class MockRequest {
  constructor(options = {}) {
    this.method = options.method || 'GET'
    this.url = options.url || '/'
    this.headers = options.headers || {}
    this.body = options.body || null
    this.query = options.query || {}
    this.params = options.params || {}
  }

  json() {
    return Promise.resolve(this.body)
  }
}

/**
 * Mock response object for testing
 */
export class MockResponse {
  constructor() {
    this.statusCode = 200
    this.headers = {}
    this.body = null
    this.ended = false
  }

  status(code) {
    this.statusCode = code
    return this
  }

  json(data) {
    this.body = data
    this.end()
    return this
  }

  send(data) {
    this.body = typeof data === 'string' ? data : JSON.stringify(data)
    this.end()
    return this
  }

  setHeader(key, value) {
    this.headers[key] = value
    return this
  }

  end() {
    this.ended = true
  }

  getResponse() {
    return {
      statusCode: this.statusCode,
      body: this.body,
      headers: this.headers,
    }
  }
}

/**
 * Create test data generators
 */
export const TestDataFactory = {
  /**
   * Generate valid report data
   */
  createReport(overrides = {}) {
    return {
      description: 'Large pothole blocking lane',
      severity: 'high',
      status: 'open',
      latitude: 20.5937,
      longitude: 78.9629,
      images: [],
      ...overrides,
    }
  },

  /**
   * Generate valid user registration data
   */
  createRegistration(overrides = {}) {
    return {
      name: 'John Doe',
      email: 'john@example.com',
      password: 'SecurePass123!',
      ...overrides,
    }
  },

  /**
   * Generate valid login data
   */
  createLogin(overrides = {}) {
    return {
      email: 'john@example.com',
      password: 'SecurePass123!',
      ...overrides,
    }
  },

  /**
   * Generate valid file upload data
   */
  createFileUpload(overrides = {}) {
    return {
      filename: 'report.jpg',
      mimetype: 'image/jpeg',
      size: 2048000, // 2MB
      ...overrides,
    }
  },

  /**
   * Generate valid vote data
   */
  createVote(overrides = {}) {
    return {
      voteType: 'upvote',
      ...overrides,
    }
  },

  /**
   * Generate MongoDB ObjectId
   */
  createObjectId() {
    return new (require('bson')).ObjectId().toString()
  }
}

/**
 * Mock session for authentication testing
 */
export const createMockSession = (overrides = {}) => ({
  user: {
    id: 'user-1',
    email: 'test@example.com',
    name: 'Test User',
    role: 'user',
    ...overrides,
  },
  expires: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
})

/**
 * Mock NextAuth session helper
 */
export const mockNextAuthSession = (overrides = {}) => {
  return {
    session: createMockSession(overrides),
    status: 'authenticated',
  }
}

const exportedTestHelpers = {
  APITestHelper,
  MockRequest,
  MockResponse,
  TestDataFactory,
  createMockSession,
  mockNextAuthSession,
}

export default exportedTestHelpers
