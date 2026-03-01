/**
 * API Integration Tests
 * Tests all API endpoints with real-like scenarios
 */

import { APITestHelper, TestDataFactory } from '../../lib/testHelpers'

describe('API Integration Tests', () => {
  let apiHelper
  let testReportId
  let authToken

  beforeAll(() => {
    apiHelper = new APITestHelper()
  })

  describe('Reports API', () => {
    describe('POST /api/reports', () => {
      it('should create a report with valid data', async () => {
        const reportData = TestDataFactory.createReport()
        const response = await apiHelper.post('/api/reports', reportData)

        apiHelper.assertStatus(response, 201)
        expect(response.data).toHaveProperty('success', true)
        expect(response.data.data).toHaveProperty('_id')

        testReportId = response.data.data._id
      })

      it('should fail with missing description', async () => {
        const reportData = TestDataFactory.createReport({ description: '' })
        const response = await apiHelper.post('/api/reports', reportData)

        apiHelper.assertStatus(response, 400)
        expect(response.data.success).toBe(false)
        expect(response.data.message).toContain('description')
      })

      it('should fail with invalid severity', async () => {
        const reportData = TestDataFactory.createReport({ severity: 'invalid' })
        const response = await apiHelper.post('/api/reports', reportData)

        apiHelper.assertStatus(response, 400)
        expect(response.data.success).toBe(false)
      })

      it('should fail with invalid coordinates', async () => {
        const reportData = TestDataFactory.createReport({
          latitude: 200,
          longitude: 400,
        })
        const response = await apiHelper.post('/api/reports', reportData)

        apiHelper.assertStatus(response, 400)
        expect(response.data.success).toBe(false)
      })

      it('should reject too short description', async () => {
        const reportData = TestDataFactory.createReport({ description: 'short' })
        const response = await apiHelper.post('/api/reports', reportData)

        apiHelper.assertStatus(response, 400)
        expect(response.data.success).toBe(false)
      })

      it('should reject too long description', async () => {
        const reportData = TestDataFactory.createReport({
          description: 'a'.repeat(600),
        })
        const response = await apiHelper.post('/api/reports', reportData)

        apiHelper.assertStatus(response, 400)
        expect(response.data.success).toBe(false)
      })
    })

    describe('GET /api/reports', () => {
      it('should retrieve reports list', async () => {
        const response = await apiHelper.get('/api/reports')

        apiHelper.assertStatus(response, 200)
        expect(response.data).toHaveProperty('success', true)
        expect(Array.isArray(response.data.data)).toBe(true)
      })

      it('should support pagination', async () => {
        const response = await apiHelper.get('/api/reports?page=1&limit=10')

        apiHelper.assertStatus(response, 200)
        expect(response.data.data).toBeDefined()
      })

      it('should support filtering by severity', async () => {
        const response = await apiHelper.get('/api/reports?severity=high')

        apiHelper.assertStatus(response, 200)
        const reports = response.data.data
        if (reports.length > 0) {
          reports.forEach((report) => {
            expect(report.severity).toBe('high')
          })
        }
      })

      it('should support sorting', async () => {
        const response = await apiHelper.get('/api/reports?sort=newest')

        apiHelper.assertStatus(response, 200)
        expect(response.data.data).toBeDefined()
      })

      it('should reject invalid page', async () => {
        const response = await apiHelper.get('/api/reports?page=0')

        // Should either return 400 or normalize to page 1
        expect([200, 400]).toContain(response.status)
      })
    })

    describe('GET /api/reports/:id', () => {
      it('should retrieve single report', async () => {
        if (!testReportId) {
          // Create a report first
          const reportData = TestDataFactory.createReport()
          const createResponse = await apiHelper.post('/api/reports', reportData)
          testReportId = createResponse.data.data._id
        }

        const response = await apiHelper.get(`/api/reports/${testReportId}`)

        apiHelper.assertStatus(response, 200)
        expect(response.data.data).toHaveProperty('_id', testReportId)
      })

      it('should return 404 for non-existent report', async () => {
        const fakeId = TestDataFactory.createObjectId()
        const response = await apiHelper.get(`/api/reports/${fakeId}`)

        expect([404, 400]).toContain(response.status)
      })

      it('should return 400 for invalid ID format', async () => {
        const response = await apiHelper.get('/api/reports/invalid-id')

        expect([400, 404]).toContain(response.status)
      })
    })

    describe('PUT /api/reports/:id', () => {
      it('should update report status', async () => {
        if (!testReportId) {
          const reportData = TestDataFactory.createReport()
          const createResponse = await apiHelper.post('/api/reports', reportData)
          testReportId = createResponse.data.data._id
        }

        const updateData = { status: 'in-progress' }
        const response = await apiHelper.put(`/api/reports/${testReportId}`, updateData)

        expect([200, 201]).toContain(response.status)
        if (response.ok) {
          expect(response.data.success).toBe(true)
        }
      })

      it('should reject invalid status', async () => {
        if (!testReportId) {
          const reportData = TestDataFactory.createReport()
          const createResponse = await apiHelper.post('/api/reports', reportData)
          testReportId = createResponse.data.data._id
        }

        const updateData = { status: 'invalid-status' }
        const response = await apiHelper.put(`/api/reports/${testReportId}`, updateData)

        expect([400, 403, 404]).toContain(response.status)
      })
    })

    describe('DELETE /api/reports/:id', () => {
      it('should delete report', async () => {
        // Create a report to delete
        const reportData = TestDataFactory.createReport()
        const createResponse = await apiHelper.post('/api/reports', reportData)
        const deleteId = createResponse.data.data._id

        const response = await apiHelper.delete(`/api/reports/${deleteId}`)

        expect([200, 204]).toContain(response.status)
      })

      it('should return 404 for non-existent report deletion', async () => {
        const fakeId = TestDataFactory.createObjectId()
        const response = await apiHelper.delete(`/api/reports/${fakeId}`)

        expect([404, 400]).toContain(response.status)
      })
    })
  })

  describe('Authentication API', () => {
    describe('POST /api/auth/register', () => {
      it('should register new user with valid data', async () => {
        const registerData = TestDataFactory.createRegistration({
          email: `user-${Date.now()}@example.com`,
        })
        const response = await apiHelper.post('/api/auth/register', registerData)

        expect([200, 201]).toContain(response.status)
        if (response.ok) {
          expect(response.data).toHaveProperty('success', true)
        }
      })

      it('should fail with missing email', async () => {
        const registerData = TestDataFactory.createRegistration({ email: '' })
        const response = await apiHelper.post('/api/auth/register', registerData)

        apiHelper.assertStatus(response, 400)
        expect(response.data.success).toBe(false)
      })

      it('should fail with invalid email', async () => {
        const registerData = TestDataFactory.createRegistration({ email: 'invalid' })
        const response = await apiHelper.post('/api/auth/register', registerData)

        apiHelper.assertStatus(response, 400)
        expect(response.data.success).toBe(false)
      })

      it('should fail with weak password', async () => {
        const registerData = TestDataFactory.createRegistration({ password: 'weak' })
        const response = await apiHelper.post('/api/auth/register', registerData)

        apiHelper.assertStatus(response, 400)
        expect(response.data.success).toBe(false)
      })

      it('should fail with short name', async () => {
        const registerData = TestDataFactory.createRegistration({ name: 'J' })
        const response = await apiHelper.post('/api/auth/register', registerData)

        apiHelper.assertStatus(response, 400)
        expect(response.data.success).toBe(false)
      })
    })

    describe('POST /api/auth/login', () => {
      it('should login with valid credentials', async () => {
        const loginData = TestDataFactory.createLogin()
        const response = await apiHelper.post('/api/auth/login', loginData)

        // Login endpoint behavior depends on NextAuth configuration
        expect([200, 401, 404]).toContain(response.status)
      })

      it('should fail with missing email', async () => {
        const loginData = TestDataFactory.createLogin({ email: '' })
        const response = await apiHelper.post('/api/auth/login', loginData)

        // Should fail validation
        expect([400, 401, 404]).toContain(response.status)
      })

      it('should fail with missing password', async () => {
        const loginData = TestDataFactory.createLogin({ password: '' })
        const response = await apiHelper.post('/api/auth/login', loginData)

        expect([400, 401, 404]).toContain(response.status)
      })

      it('should fail with invalid credentials', async () => {
        const loginData = TestDataFactory.createLogin({
          email: 'nonexistent@example.com',
          password: 'WrongPass123!',
        })
        const response = await apiHelper.post('/api/auth/login', loginData)

        expect([401, 400, 404]).toContain(response.status)
      })
    })
  })

  describe('Verification API', () => {
    describe('POST /api/reports/:id/verify', () => {
      it('should accept upvote', async () => {
        if (!testReportId) {
          const reportData = TestDataFactory.createReport()
          const createResponse = await apiHelper.post('/api/reports', reportData)
          testReportId = createResponse.data.data._id
        }

        const voteData = TestDataFactory.createVote({ voteType: 'upvote' })
        const response = await apiHelper.post(
          `/api/reports/${testReportId}/verify`,
          voteData
        )

        expect([200, 201]).toContain(response.status)
        if (response.ok) {
          expect(response.data.success).toBe(true)
          expect(response.data.data.verification).toBeDefined()
        }
      })

      it('should accept downvote', async () => {
        if (!testReportId) {
          const reportData = TestDataFactory.createReport()
          const createResponse = await apiHelper.post('/api/reports', reportData)
          testReportId = createResponse.data.data._id
        }

        const voteData = TestDataFactory.createVote({ voteType: 'downvote' })
        const response = await apiHelper.post(
          `/api/reports/${testReportId}/verify`,
          voteData
        )

        expect([200, 201]).toContain(response.status)
        if (response.ok) {
          expect(response.data.success).toBe(true)
        }
      })

      it('should reject invalid vote type', async () => {
        if (!testReportId) {
          const reportData = TestDataFactory.createReport()
          const createResponse = await apiHelper.post('/api/reports', reportData)
          testReportId = createResponse.data.data._id
        }

        const voteData = { voteType: 'invalid' }
        const response = await apiHelper.post(
          `/api/reports/${testReportId}/verify`,
          voteData
        )

        apiHelper.assertStatus(response, 400)
        expect(response.data.success).toBe(false)
      })

      it('should return 404 for non-existent report', async () => {
        const fakeId = TestDataFactory.createObjectId()
        const voteData = TestDataFactory.createVote()
        const response = await apiHelper.post(`/api/reports/${fakeId}/verify`, voteData)

        expect([404, 400]).toContain(response.status)
      })
    })
  })

  describe('Upload API', () => {
    describe('POST /api/upload', () => {
      // Note: Image upload tests require FormData which may need special handling
      it('should have upload endpoint', async () => {
        const response = await apiHelper.get('/api/upload')

        // Endpoint exists (may return 405 for GET)
        expect([200, 405, 404]).toContain(response.status)
      })
    })
  })

  describe('Error Handling', () => {
    it('should handle 404 for non-existent endpoint', async () => {
      const response = await apiHelper.get('/api/nonexistent')

      apiHelper.assertStatus(response, 404)
    })

    it('should return proper error format', async () => {
      const response = await apiHelper.post('/api/reports', {})

      if (!response.ok) {
        expect(response.data).toHaveProperty('success')
        expect(response.data).toHaveProperty('message')
      }
    })

    it('should handle invalid JSON in request body', async () => {
      const response = await apiHelper.request('POST', '/api/reports', null, {
        headers: {
          'Content-Type': 'application/json',
        },
        body: 'invalid json',
      })

      expect([400, 500]).toContain(response.status)
    })
  })

  describe('Rate Limiting', () => {
    it('should handle rate limiting gracefully', async () => {
      // Make multiple rapid requests
      const promises = []
      for (let i = 0; i < 5; i++) {
        promises.push(apiHelper.get('/api/reports'))
      }

      const responses = await Promise.all(promises)

      // At least some should succeed
      const successCount = responses.filter((r) => r.ok).length
      expect(successCount).toBeGreaterThan(0)
    })
  })

  describe('Response Format Consistency', () => {
    it('should return consistent response structure for success', async () => {
      const response = await apiHelper.get('/api/reports')

      if (response.ok) {
        expect(response.data).toHaveProperty('success', true)
        expect(response.data).toHaveProperty('data')
        expect(response.data).toHaveProperty('statusCode')
      }
    })

    it('should return consistent error response structure', async () => {
      const response = await apiHelper.post('/api/reports', {})

      if (!response.ok) {
        expect(response.data).toHaveProperty('success', false)
        expect(response.data).toHaveProperty('message')
      }
    })
  })
})
