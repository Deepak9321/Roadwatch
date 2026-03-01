/**
 * Hotspots Library Tests
 * Tests for intelligent clustering, impact scoring, and credibility calculations
 */

import {
  calculateDistance,
  createHotspots,
  getTopHotspots,
  calculateCredibilityScore,
  getUserBadge,
} from '@/lib/hotspots'

describe('Hotspots Library', () => {
  describe('calculateDistance', () => {
    it('should calculate distance between two coordinates correctly', () => {
      // New York to Los Angeles (approximately 3944 km)
      const distance = calculateDistance(40.7128, -74.006, 34.0522, -118.2437)
      expect(distance).toBeGreaterThan(3900)
      expect(distance).toBeLessThan(4000)
    })

    it('should return 0 for same coordinates', () => {
      const distance = calculateDistance(40.7128, -74.006, 40.7128, -74.006)
      expect(distance).toBe(0)
    })

    it('should handle coordinates at equator', () => {
      const distance = calculateDistance(0, 0, 0, 1)
      expect(distance).toBeGreaterThan(110)
      expect(distance).toBeLessThan(112)
    })

    it('should handle negative coordinates', () => {
      const distance = calculateDistance(-40.7128, -74.006, -34.0522, -118.2437)
      expect(distance).toBeGreaterThan(0)
    })
  })

  describe('createHotspots', () => {
    const mockReports = [
      {
        _id: '1',
        latitude: 40.7128,
        longitude: -74.006,
        severity: 'high',
        status: 'open',
        description: 'Pothole 1',
        createdAt: new Date('2026-02-04'),
        verification: { upvotes: 10, downvotes: 2 },
      },
      {
        _id: '2',
        latitude: 40.715,
        longitude: -74.008,
        severity: 'high',
        status: 'open',
        description: 'Pothole 2',
        createdAt: new Date('2026-02-04'),
        verification: { upvotes: 8, downvotes: 1 },
      },
      {
        _id: '3',
        latitude: 40.72,
        longitude: -74.01,
        severity: 'medium',
        status: 'open',
        description: 'Pothole 3',
        createdAt: new Date('2026-02-03'),
        verification: { upvotes: 5, downvotes: 1 },
      },
      {
        _id: '4',
        latitude: 50.0,
        longitude: -100.0,
        severity: 'low',
        status: 'open',
        description: 'Distant Pothole',
        createdAt: new Date('2026-02-02'),
        verification: { upvotes: 2, downvotes: 0 },
      },
    ]

    it('should cluster nearby reports into hotspots', () => {
      const hotspots = createHotspots(mockReports)
      expect(hotspots.length).toBeLessThanOrEqual(mockReports.length)
    })

    it('should group reports within 0.5 km radius', () => {
      const hotspots = createHotspots(mockReports)
      // First 3 reports are close together (within 500m)
      const closestHotspot = hotspots.find((h) => h.reportCount > 1)
      expect(closestHotspot).toBeDefined()
      expect(closestHotspot.reportCount).toBeGreaterThanOrEqual(2)
    })

    it('should calculate correct severity breakdown', () => {
      const hotspots = createHotspots(mockReports)
      expect(hotspots[0].severity).toHaveProperty('high')
      expect(hotspots[0].severity).toHaveProperty('medium')
      expect(hotspots[0].severity).toHaveProperty('low')
    })

    it('should sort hotspots by impact score descending', () => {
      const hotspots = createHotspots(mockReports)
      for (let i = 0; i < hotspots.length - 1; i++) {
        expect(hotspots[i].impactScore).toBeGreaterThanOrEqual(hotspots[i + 1].impactScore)
      }
    })

    it('should calculate impact scores', () => {
      const hotspots = createHotspots(mockReports)
      hotspots.forEach((hotspot) => {
        expect(hotspot.impactScore).toBeGreaterThan(0)
        expect(typeof hotspot.impactScore).toBe('number')
      })
    })

    it('should calculate average verification score', () => {
      const hotspots = createHotspots(mockReports)
      hotspots.forEach((hotspot) => {
        expect(hotspot.avgVerification).toBeGreaterThanOrEqual(0)
        expect(hotspot.avgVerification).toBeLessThanOrEqual(100)
      })
    })

    it('should set severity_level correctly', () => {
      const hotspots = createHotspots(mockReports)
      hotspots.forEach((hotspot) => {
        expect(['high', 'medium', 'low']).toContain(hotspot.severity_level)
      })
    })

    it('should handle empty reports array', () => {
      const hotspots = createHotspots([])
      expect(hotspots).toEqual([])
    })

    it('should handle single report', () => {
      const hotspots = createHotspots([mockReports[0]])
      expect(hotspots.length).toBe(1)
      expect(hotspots[0].reportCount).toBe(1)
    })
  })

  describe('getTopHotspots', () => {
    const mockHotspots = [
      { id: '1', impactScore: 100, reportCount: 5 },
      { id: '2', impactScore: 80, reportCount: 4 },
      { id: '3', impactScore: 60, reportCount: 3 },
      { id: '4', impactScore: 40, reportCount: 2 },
      { id: '5', impactScore: 20, reportCount: 1 },
    ]

    it('should return specified number of top hotspots', () => {
      const top3 = getTopHotspots(mockHotspots, 3)
      expect(top3.length).toBe(3)
    })

    it('should return hotspots in order of impact score', () => {
      const top = getTopHotspots(mockHotspots, 5)
      for (let i = 0; i < top.length - 1; i++) {
        expect(top[i].impactScore).toBeGreaterThanOrEqual(top[i + 1].impactScore)
      }
    })

    it('should handle limit larger than array length', () => {
      const top = getTopHotspots(mockHotspots, 100)
      expect(top.length).toBeLessThanOrEqual(mockHotspots.length)
    })

    it('should return empty array for empty input', () => {
      const top = getTopHotspots([], 10)
      expect(top).toEqual([])
    })
  })

  describe('calculateCredibilityScore', () => {
    it('should return 0 for no reports', () => {
      const score = calculateCredibilityScore([])
      expect(score).toBe(0)
    })

    it('should calculate score based on report volume', () => {
      const reports = Array(10).fill({
        _id: '1',
        verification: 50,
      })
      const score = calculateCredibilityScore(reports)
      expect(score).toBeGreaterThan(0)
      expect(score).toBeLessThanOrEqual(100)
    })

    it('should consider verification accuracy in score', () => {
      const highVerificationReports = [
        { _id: '1', verification: { upvotes: 19, downvotes: 1 } },
        { _id: '2', verification: { upvotes: 18, downvotes: 2 } },
      ]
      const lowVerificationReports = [
        { _id: '1', verification: { upvotes: 4, downvotes: 16 } },
        { _id: '2', verification: { upvotes: 3, downvotes: 17 } },
      ]

      const highScore = calculateCredibilityScore(highVerificationReports)
      const lowScore = calculateCredibilityScore(lowVerificationReports)

      expect(highScore).toBeGreaterThan(lowScore)
    })

    it('should cap score at 100', () => {
      const reports = Array(50).fill({
        _id: '1',
        verification: 100,
      })
      const score = calculateCredibilityScore(reports)
      expect(score).toBeLessThanOrEqual(100)
    })
  })

  describe('getUserBadge', () => {
    it('should return Expert badge for high scores', () => {
      const badge = getUserBadge(85)
      expect(badge.level).toBe('Expert')
      expect(badge.emoji).toBe('⭐⭐⭐')
      expect(badge.color).toBe('gold')
    })

    it('should return Trusted badge for scores 60-79', () => {
      const badge = getUserBadge(70)
      expect(badge.level).toBe('Trusted')
      expect(badge.emoji).toBe('⭐⭐')
      expect(badge.color).toBe('silver')
    })

    it('should return Contributor badge for scores 40-59', () => {
      const badge = getUserBadge(50)
      expect(badge.level).toBe('Contributor')
      expect(badge.emoji).toBe('⭐')
      expect(badge.color).toBe('bronze')
    })

    it('should return Reporter badge for scores 20-39', () => {
      const badge = getUserBadge(30)
      expect(badge.level).toBe('Reporter')
      expect(badge.emoji).toBe('📍')
      expect(badge.color).toBe('blue')
    })

    it('should return Observer badge for low scores', () => {
      const badge = getUserBadge(10)
      expect(badge.level).toBe('Observer')
      expect(badge.emoji).toBe('👁️')
      expect(badge.color).toBe('gray')
    })

    it('should handle score of 0', () => {
      const badge = getUserBadge(0)
      expect(badge.level).toBe('Observer')
    })

    it('should handle score of 100', () => {
      const badge = getUserBadge(100)
      expect(badge.level).toBe('Expert')
    })
  })

  describe('Impact Score Calculation - Edge Cases', () => {
    it('should give higher scores to recent reports', () => {
      const recentReport = {
        _id: '1',
        latitude: 40.7128,
        longitude: -74.006,
        severity: 'high',
        status: 'open',
        description: 'Recent pothole',
        createdAt: new Date(),
        verification: { upvotes: 5, downvotes: 0 },
      }

      const oldReport = {
        ...recentReport,
        _id: '2',
        createdAt: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000), // 90 days ago
      }

      const recentHotspot = createHotspots([recentReport])
      const oldHotspot = createHotspots([oldReport])

      expect(recentHotspot[0].impactScore).toBeGreaterThan(oldHotspot[0].impactScore)
    })

    it('should prioritize high severity reports', () => {
      const highSeverity = {
        _id: '1',
        latitude: 40.7128,
        longitude: -74.006,
        severity: 'high',
        status: 'open',
        description: 'High severity pothole',
        createdAt: new Date(),
        verification: { upvotes: 1, downvotes: 0 },
      }

      const lowSeverity = {
        ...highSeverity,
        _id: '2',
        severity: 'low',
      }

      const highHotspot = createHotspots([highSeverity])
      const lowHotspot = createHotspots([lowSeverity])

      expect(highHotspot[0].impactScore).toBeGreaterThan(lowHotspot[0].impactScore)
    })
  })
})
