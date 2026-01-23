import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { EventBus } from '../EventBus.js'
import type { EventMap, SubscriptionOptions, EventBusError } from '../EventBus.js'

interface TestEvents extends EventMap {
  'user-joined': (userId: string, timestamp: number) => void
  'message-sent': (message: string, userId: string) => void
  'error-occurred': (error: Error) => void
  'data-updated': (data: Record<string, unknown>) => void
  [key: string]: (...args: unknown[]) => void
}

describe('EventBus', () => {
  let eventBus: EventBus<TestEvents>
  let mockLogger: any

  beforeEach(() => {
    mockLogger = {
      debug: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn()
    }
    eventBus = new EventBus(mockLogger)
  })

  afterEach(() => {
    eventBus.clearAllSubscriptions()
    vi.clearAllMocks()
  })

  describe('subscription management', () => {
    it('should successfully subscribe to an event', () => {
      const listener = vi.fn()
      const result = eventBus.subscribe('user-joined', listener)

      expect(result.ok).toBe(true)
      if (result.ok) {
        expect(result.value).toMatch(/^sub_\d+$/)
      }
      expect(eventBus.getSubscriptionCount('user-joined')).toBe(1)
      expect(mockLogger.debug).toHaveBeenCalledWith(
        'Subscription created',
        expect.objectContaining({
          eventType: 'user-joined',
          totalSubscriptions: 1
        })
      )
    })

    it('should handle multiple subscriptions to the same event', () => {
      const listener1 = vi.fn()
      const listener2 = vi.fn()
      
      const result1 = eventBus.subscribe('user-joined', listener1)
      const result2 = eventBus.subscribe('user-joined', listener2)

      expect(result1.ok).toBe(true)
      expect(result2.ok).toBe(true)
      expect(eventBus.getSubscriptionCount('user-joined')).toBe(2)
    })

    it('should successfully unsubscribe from an event', () => {
      const listener = vi.fn()
      const subscribeResult = eventBus.subscribe('user-joined', listener)
      
      expect(subscribeResult.ok).toBe(true)
      if (!subscribeResult.ok) return

      const unsubscribeResult = eventBus.unsubscribe(subscribeResult.value)
      
      expect(unsubscribeResult.ok).toBe(true)
      expect(eventBus.getSubscriptionCount('user-joined')).toBe(0)
    })

    it('should return error when unsubscribing non-existent subscription', () => {
      const result = eventBus.unsubscribe('sub_999' as any)
      
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error.type).toBe('subscription-failed')
        expect(result.error.originalError.message).toContain('Subscription not found')
      }
    })

    it('should handle once option correctly', async () => {
      const listener = vi.fn()
      const options: SubscriptionOptions = { once: true }
      
      eventBus.subscribe('user-joined', listener, options)
      
      await eventBus.emit('user-joined', 'user1', Date.now())
      await eventBus.emit('user-joined', 'user2', Date.now())
      
      expect(listener).toHaveBeenCalledTimes(1)
      expect(eventBus.getSubscriptionCount('user-joined')).toBe(0)
    })
  })

  describe('event emission', () => {
    it('should emit event to all subscribers', async () => {
      const listener1 = vi.fn()
      const listener2 = vi.fn()
      const timestamp = Date.now()
      
      eventBus.subscribe('user-joined', listener1)
      eventBus.subscribe('user-joined', listener2)
      
      const result = await eventBus.emit('user-joined', 'user1', timestamp)
      
      expect(result.ok).toBe(true)
      if (result.ok) {
        expect(result.value.listenersCount).toBe(2)
        expect(result.value.success).toBe(true)
        expect(result.value.errorCount).toBe(0)
      }
      
      expect(listener1).toHaveBeenCalledWith(
        expect.objectContaining({
          eventType: 'user-joined',
          attempt: 1
        }),
        'user1',
        timestamp
      )
      expect(listener2).toHaveBeenCalledWith(
        expect.objectContaining({
          eventType: 'user-joined',
          attempt: 1
        }),
        'user1',
        timestamp
      )
    })

    it('should handle event emission with no subscribers', async () => {
      const result = await eventBus.emit('user-joined', 'user1', Date.now())
      
      expect(result.ok).toBe(true)
      if (result.ok) {
        expect(result.value.listenersCount).toBe(0)
        expect(result.value.success).toBe(true)
      }
    })

    it('should handle listener errors gracefully', async () => {
      const workingListener = vi.fn()
      const errorListener = vi.fn(() => { throw new Error('Listener error') })
      
      eventBus.subscribe('user-joined', workingListener)
      eventBus.subscribe('user-joined', errorListener)
      
      const result = await eventBus.emit('user-joined', 'user1', Date.now())
      
      expect(result.ok).toBe(true)
      if (result.ok) {
        expect(result.value.listenersCount).toBe(2)
        expect(result.value.success).toBe(false)
        expect(result.value.errorCount).toBe(1)
      }
      
      expect(workingListener).toHaveBeenCalled()
      expect(errorListener).toHaveBeenCalled()
      expect(mockLogger.error).toHaveBeenCalledWith(
        'Listener execution failed',
        expect.objectContaining({
          eventType: 'user-joined'
        })
      )
    })

    it('should handle async listeners', async () => {
      const asyncListener = vi.fn(async () => {
        await new Promise(resolve => setTimeout(resolve, 10))
      })
      
      eventBus.subscribe('user-joined', asyncListener)
      
      const result = await eventBus.emit('user-joined', 'user1', Date.now())
      
      expect(result.ok).toBe(true)
      expect(asyncListener).toHaveBeenCalled()
    })
  })

  describe('retry logic', () => {
    it('should retry failed listeners according to retryCount', async () => {
      let callCount = 0
      const flakyListener = vi.fn(() => {
        callCount++
        if (callCount < 3) {
          throw new Error('Temporary failure')
        }
      })
      
      const options: SubscriptionOptions = { retryCount: 2, timeout: 1000 }
      eventBus.subscribe('user-joined', flakyListener, options)
      
      const result = await eventBus.emit('user-joined', 'user1', Date.now())
      
      expect(result.ok).toBe(true)
      expect(flakyListener).toHaveBeenCalledTimes(3)
      if (result.ok) {
        expect(result.value.errorCount).toBe(0)
      }
    })

    it('should fail after exhausting retries', async () => {
      const alwaysFailingListener = vi.fn(() => {
        throw new Error('Always fails')
      })
      
      const options: SubscriptionOptions = { retryCount: 1, timeout: 1000 }
      eventBus.subscribe('user-joined', alwaysFailingListener, options)
      
      const result = await eventBus.emit('user-joined', 'user1', Date.now())
      
      expect(result.ok).toBe(true)
      if (result.ok) {
        expect(result.value.errorCount).toBe(1)
      }
      expect(alwaysFailingListener).toHaveBeenCalledTimes(2)
    })
  })

  describe('timeout handling', () => {
    it('should timeout slow listeners', async () => {
      const slowListener = vi.fn(async () => {
        await new Promise(resolve => setTimeout(resolve, 100))
      })
      
      const options: SubscriptionOptions = { timeout: 50 }
      eventBus.subscribe('user-joined', slowListener, options)
      
      const result = await eventBus.emit('user-joined', 'user1', Date.now())
      
      expect(result.ok).toBe(true)
      if (result.ok) {
        expect(result.value.errorCount).toBe(1)
      }
    })
  })

  describe('metrics', () => {
    it('should track metrics for events', async () => {
      const listener = vi.fn()
      eventBus.subscribe('user-joined', listener)
      
      await eventBus.emit('user-joined', 'user1', Date.now())
      
      const metrics = eventBus.getMetrics('user-joined')
      expect(metrics['user-joined']).toMatchObject({
        eventType: 'user-joined',
        listenersCount: 1,
        success: true,
        errorCount: 0
      })
      expect(metrics['user-joined'].executionTimeMs).toBeGreaterThanOrEqual(0)
    })

    it('should return all metrics when no eventType specified', async () => {
      const listener1 = vi.fn()
      const listener2 = vi.fn()
      
      eventBus.subscribe('user-joined', listener1)
      eventBus.subscribe('message-sent', listener2)
      
      await eventBus.emit('user-joined', 'user1', Date.now())
      await eventBus.emit('message-sent', 'hello', 'user1')
      
      const allMetrics = eventBus.getMetrics()
      expect(Object.keys(allMetrics)).toHaveLength(2)
      expect(allMetrics).toHaveProperty('user-joined')
      expect(allMetrics).toHaveProperty('message-sent')
    })
  })

  describe('subscription counting', () => {
    it('should count subscriptions correctly', () => {
      const listener = vi.fn()
      
      expect(eventBus.getSubscriptionCount()).toBe(0)
      expect(eventBus.getSubscriptionCount('user-joined')).toBe(0)
      
      eventBus.subscribe('user-joined', listener)
      eventBus.subscribe('user-joined', listener)
      eventBus.subscribe('message-sent', listener)
      
      expect(eventBus.getSubscriptionCount()).toBe(3)
      expect(eventBus.getSubscriptionCount('user-joined')).toBe(2)
      expect(eventBus.getSubscriptionCount('message-sent')).toBe(1)
    })
  })

  describe('cleanup', () => {
    it('should clear all subscriptions', () => {
      const listener = vi.fn()
      
      eventBus.subscribe('user-joined', listener)
      eventBus.subscribe('message-sent', listener)
      
      expect(eventBus.getSubscriptionCount()).toBe(2)
      
      eventBus.clearAllSubscriptions()
      
      expect(eventBus.getSubscriptionCount()).toBe(0)
      expect(mockLogger.info).toHaveBeenCalledWith(
        'All subscriptions cleared',
        expect.objectContaining({
          clearedCount: 2
        })
      )
    })
  })

  describe('structured logging', () => {
    it('should log with trace IDs and structured data', async () => {
      const listener = vi.fn()
      eventBus.subscribe('user-joined', listener)
      
      await eventBus.emit('user-joined', 'user1', Date.now())
      
      expect(mockLogger.debug).toHaveBeenCalledWith(
        'Subscription created',
        expect.objectContaining({
          traceId: expect.stringMatching(/^evt_\d+_[a-z0-9]+$/),
          eventType: 'user-joined'
        })
      )
      
      expect(mockLogger.info).toHaveBeenCalledWith(
        'Event emission started',
        expect.objectContaining({
          traceId: expect.stringMatching(/^evt_\d+_[a-z0-9]+$/),
          eventType: 'user-joined'
        })
      )
    })
  })

  describe('type safety', () => {
    it('should enforce correct event types at compile time', () => {
      const typedListener = (_context: any, userId: string, timestamp: number) => {
        expect(typeof userId).toBe('string')
        expect(typeof timestamp).toBe('number')
      }
      
      eventBus.subscribe('user-joined', typedListener)
    })
  })

  describe('property-based testing', () => {
    it('should handle rapid subscription and unsubscription', () => {
      const subscriptionIds: any[] = []
      
      for (let i = 0; i < 100; i++) {
        const listener = vi.fn()
        const result = eventBus.subscribe('user-joined', listener)
        if (result.ok) {
          subscriptionIds.push(result.value)
        }
      }
      
      expect(eventBus.getSubscriptionCount('user-joined')).toBe(100)
      
      for (const id of subscriptionIds) {
        eventBus.unsubscribe(id)
      }
      
      expect(eventBus.getSubscriptionCount('user-joined')).toBe(0)
    })

    it('should handle concurrent event emissions', async () => {
      const listener = vi.fn()
      eventBus.subscribe('user-joined', listener)
      
      const emissions = Array(50).fill(0).map((_, i) => 
        eventBus.emit('user-joined', `user${i}`, Date.now())
      )
      
      const results = await Promise.all(emissions)
      
      expect(results.every(result => result.ok)).toBe(true)
      expect(listener).toHaveBeenCalledTimes(50)
    })
  })
})