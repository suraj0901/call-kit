import type { Result } from '../types/errors.js'

type EventMap = Record<string, (...args: unknown[]) => void>

type TraceId = string & { readonly __brand: 'TraceId' }
type SubscriptionId = string & { readonly __brand: 'SubscriptionId' }

interface EventMetrics {
  readonly eventType: string
  readonly listenersCount: number
  readonly executionTimeMs: number
  readonly success: boolean
  readonly errorCount: number
}

interface EventBusError {
  readonly type: 'subscription-failed' | 'emission-failed' | 'listener-error'
  readonly eventType: string
  readonly correlationId: TraceId
  readonly originalError: Error
  readonly timestamp: number
}

interface SubscriptionOptions {
  readonly once?: boolean
  readonly timeout?: number
  readonly retryCount?: number
}

interface EventContext {
  readonly traceId: TraceId
  readonly timestamp: number
  readonly eventType: string
  readonly attempt: number
}

type EventListener<T extends unknown[]> = (context: EventContext, ...args: T) => void | Promise<void>

interface Subscription {
  readonly id: SubscriptionId
  readonly eventType: string
  readonly listener: EventListener<unknown[]>
  readonly options: Required<SubscriptionOptions>
  readonly createdAt: number
  active: boolean
}

interface EventBusLogger {
  debug(message: string, data?: Record<string, unknown>): void
  info(message: string, data?: Record<string, unknown>): void
  warn(message: string, data?: Record<string, unknown>): void
  error(message: string, data?: Record<string, unknown>): void
}

class DefaultLogger implements EventBusLogger {
  constructor(private readonly enabled: boolean = true) {}

  debug(message: string, data?: Record<string, unknown>): void {
    if (this.enabled) {
      console.debug(JSON.stringify({ level: 'DEBUG', message, ...data, timestamp: Date.now() }))
    }
  }

  info(message: string, data?: Record<string, unknown>): void {
    if (this.enabled) {
      console.info(JSON.stringify({ level: 'INFO', message, ...data, timestamp: Date.now() }))
    }
  }

  warn(message: string, data?: Record<string, unknown>): void {
    if (this.enabled) {
      console.warn(JSON.stringify({ level: 'WARN', message, ...data, timestamp: Date.now() }))
    }
  }

  error(message: string, data?: Record<string, unknown>): void {
    if (this.enabled) {
      console.error(JSON.stringify({ level: 'ERROR', message, ...data, timestamp: Date.now() }))
    }
  }
}

export class EventBus<T extends EventMap> {
  private readonly subscriptions = new Map<string, Set<Subscription>>()
  private readonly metrics = new Map<string, EventMetrics>()
  private readonly logger: EventBusLogger
  private nextSubscriptionId = 0

  constructor(logger?: EventBusLogger) {
    this.logger = logger ?? new DefaultLogger()
  }

  subscribe<K extends keyof T>(
    eventType: K,
    listener: EventListener<Parameters<T[K]>>,
    options: SubscriptionOptions = {}
  ): Result<SubscriptionId, EventBusError> {
    const traceId = this.generateTraceId()
    const startTime = performance.now()
    
    try {
      const subscriptionId = this.generateSubscriptionId()
      const subscription: Subscription = {
        id: subscriptionId,
        eventType: eventType as string,
        listener: listener as EventListener<unknown[]>,
        options: {
          once: options.once ?? false,
          timeout: options.timeout ?? 5000,
          retryCount: options.retryCount ?? 0
        },
        createdAt: Date.now(),
        active: true
      }

      if (!this.subscriptions.has(eventType as string)) {
        this.subscriptions.set(eventType as string, new Set())
      }
      
      this.subscriptions.get(eventType as string)!.add(subscription)
      
      const durationMs = performance.now() - startTime
      
      this.logger.debug('Subscription created', {
        traceId,
        eventType: eventType as string,
        subscriptionId,
        durationMs,
        totalSubscriptions: this.subscriptions.get(eventType as string)!.size
      })
      
      return { ok: true, value: subscriptionId }
    } catch (error) {
      const durationMs = performance.now() - startTime
      const busError: EventBusError = {
        type: 'subscription-failed',
        eventType: eventType as string,
        correlationId: traceId,
        originalError: error as Error,
        timestamp: Date.now()
      }
      
      this.logger.error('Subscription failed', {
        traceId,
        eventType: eventType as string,
        error: busError,
        durationMs
      })
      
      return { ok: false, error: busError }
    }
  }

  unsubscribe(subscriptionId: SubscriptionId): Result<void, EventBusError> {
    const traceId = this.generateTraceId()
    const startTime = performance.now()
    
    try {
      for (const [eventType, subscriptions] of Array.from(this.subscriptions.entries())) {
        const subscription = Array.from(subscriptions).find((s: Subscription) => s.id === subscriptionId)
        if (subscription) {
          subscription.active = false
          subscriptions.delete(subscription)
          
          if (subscriptions.size === 0) {
            this.subscriptions.delete(eventType)
          }
          
          const durationMs = performance.now() - startTime
          
          this.logger.debug('Subscription removed', {
            traceId,
            eventType,
            subscriptionId,
            durationMs,
            remainingSubscriptions: subscriptions.size
          })
          
          return { ok: true, value: undefined }
        }
      }
      
      const durationMs = performance.now() - startTime
      const busError: EventBusError = {
        type: 'subscription-failed',
        eventType: 'unknown',
        correlationId: traceId,
        originalError: new Error(`Subscription not found: ${subscriptionId}`),
        timestamp: Date.now()
      }
      
      this.logger.warn('Subscription not found', {
        traceId,
        subscriptionId,
        durationMs
      })
      
      return { ok: false, error: busError }
    } catch (error) {
      const durationMs = performance.now() - startTime
      const busError: EventBusError = {
        type: 'subscription-failed',
        eventType: 'unknown',
        correlationId: traceId,
        originalError: error as Error,
        timestamp: Date.now()
      }
      
      this.logger.error('Unsubscribe failed', {
        traceId,
        subscriptionId,
        error: busError,
        durationMs
      })
      
      return { ok: false, error: busError }
    }
  }

  async emit<K extends keyof T>(
    eventType: K,
    ...args: Parameters<T[K]>
  ): Promise<Result<EventMetrics, EventBusError>> {
    const traceId = this.generateTraceId()
    const startTime = performance.now()
    const timestamp = Date.now()
    
    try {
      const subscriptions = this.subscriptions.get(eventType as string)
      if (!subscriptions || subscriptions.size === 0) {
        const durationMs = performance.now() - startTime
        const metrics: EventMetrics = {
          eventType: eventType as string,
          listenersCount: 0,
          executionTimeMs: durationMs,
          success: true,
          errorCount: 0
        }
        
        this.updateMetrics(eventType as string, metrics)
        
        this.logger.debug('Event emitted with no listeners', {
          traceId,
          eventType: eventType as string,
          durationMs
        })
        
        return { ok: true, value: metrics }
      }

      let errorCount = 0
      const activeSubscriptions = Array.from(subscriptions).filter(s => s.active)
      
      this.logger.info('Event emission started', {
        traceId,
        eventType: eventType as string,
        listenersCount: activeSubscriptions.length,
        args: args.length
      })

      const promises = activeSubscriptions.map(async (subscription) => {
        const context: EventContext = {
          traceId,
          timestamp,
          eventType: eventType as string,
          attempt: 1
        }
        
        try {
          await this.executeListenerWithRetry(subscription, context, args)
          
          if (subscription.options.once) {
            subscription.active = false
            subscriptions.delete(subscription)
          }
        } catch (error) {
          errorCount++
          this.logger.error('Listener execution failed', {
            traceId,
            eventType: eventType as string,
            subscriptionId: subscription.id,
            error: (error as Error).message
          })
        }
      })

      await Promise.allSettled(promises)
      
      if (subscriptions.size === 0) {
        this.subscriptions.delete(eventType as string)
      }
      
      const durationMs = performance.now() - startTime
      const metrics: EventMetrics = {
        eventType: eventType as string,
        listenersCount: activeSubscriptions.length,
        executionTimeMs: durationMs,
        success: errorCount === 0,
        errorCount
      }
      
      this.updateMetrics(eventType as string, metrics)
      
      this.logger.info('Event emission completed', {
        traceId,
        eventType: eventType as string,
        durationMs,
        errorCount,
        resultStatus: errorCount === 0 ? 'success' : 'partial_failure'
      })
      
      return { ok: true, value: metrics }
    } catch (error) {
      const durationMs = performance.now() - startTime
      const busError: EventBusError = {
        type: 'emission-failed',
        eventType: eventType as string,
        correlationId: traceId,
        originalError: error as Error,
        timestamp: Date.now()
      }
      
      this.logger.error('Event emission failed', {
        traceId,
        eventType: eventType as string,
        error: busError,
        durationMs
      })
      
      return { ok: false, error: busError }
    }
  }

  getMetrics(eventType?: string): Record<string, EventMetrics> {
    if (eventType) {
      const metric = this.metrics.get(eventType)
      return metric ? { [eventType]: metric } : {}
    }
    return Object.fromEntries(this.metrics)
  }

  getSubscriptionCount(eventType?: string): number {
    if (eventType) {
      return this.subscriptions.get(eventType)?.size ?? 0
    }
    return Array.from(this.subscriptions.values()).reduce((sum, subs) => sum + subs.size, 0)
  }

  clearAllSubscriptions(): void {
    const traceId = this.generateTraceId()
    const totalSubscriptions = this.getSubscriptionCount()
    
    for (const subscriptions of Array.from(this.subscriptions.values())) {
      for (const subscription of Array.from(subscriptions)) {
        subscription.active = false
      }
    }
    
    this.subscriptions.clear()
    
    this.logger.info('All subscriptions cleared', {
      traceId,
      clearedCount: totalSubscriptions
    })
  }

  private async executeListenerWithRetry(
    subscription: Subscription,
    context: EventContext,
    args: unknown[]
  ): Promise<void> {
    let lastError: Error | null = null
    
    for (let attempt = 1; attempt <= subscription.options.retryCount + 1; attempt++) {
      const attemptContext = { ...context, attempt }
      
      try {
        const timeoutPromise = new Promise<never>((_, reject) => {
          setTimeout(() => reject(new Error('Listener timeout')), subscription.options.timeout)
        })
        
        const executionPromise = Promise.resolve(subscription.listener(attemptContext, ...args))
        
        await Promise.race([executionPromise, timeoutPromise])
        return
      } catch (error) {
        lastError = error as Error
        
        if (attempt < subscription.options.retryCount + 1) {
          const backoffMs = Math.min(1000 * Math.pow(2, attempt - 1) + Math.random() * 100, 5000)
          await new Promise(resolve => setTimeout(resolve, backoffMs))
        }
      }
    }
    
    throw lastError
  }

  private generateTraceId(): TraceId {
    return `evt_${Date.now()}_${Math.random().toString(36).substring(2, 11)}` as TraceId
  }

  private generateSubscriptionId(): SubscriptionId {
    return `sub_${++this.nextSubscriptionId}` as SubscriptionId
  }

  private updateMetrics(eventType: string, newMetrics: EventMetrics): void {
    this.metrics.set(eventType, newMetrics)
  }
}

export type { EventMap, TraceId, SubscriptionId, EventMetrics, EventBusError, SubscriptionOptions, EventContext, EventListener }
