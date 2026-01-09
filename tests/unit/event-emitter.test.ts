import { describe, it, expect, vi } from 'vitest'
import { TypedEventEmitter } from '../../src/event-emitter.js'

interface TestEvents {
  'test-event': (message: string, count: number) => void
  'error': (error: Error) => void
  'simple': () => void
}

describe('TypedEventEmitter', () => {
  it('should emit and receive events', () => {
    const emitter = new TypedEventEmitter<TestEvents>()
    const handler = vi.fn()
    
    emitter.on('test-event', handler)
    emitter.emit('test-event', 'hello', 42)
    
    expect(handler).toHaveBeenCalledWith('hello', 42)
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('should support multiple handlers for same event', () => {
    const emitter = new TypedEventEmitter<TestEvents>()
    const handler1 = vi.fn()
    const handler2 = vi.fn()
    
    emitter.on('test-event', handler1)
    emitter.on('test-event', handler2)
    emitter.emit('test-event', 'test', 1)
    
    expect(handler1).toHaveBeenCalledWith('test', 1)
    expect(handler2).toHaveBeenCalledWith('test', 1)
  })

  it('should remove specific handlers', () => {
    const emitter = new TypedEventEmitter<TestEvents>()
    const handler1 = vi.fn()
    const handler2 = vi.fn()
    
    emitter.on('test-event', handler1)
    emitter.on('test-event', handler2)
    emitter.off('test-event', handler1)
    emitter.emit('test-event', 'test', 1)
    
    expect(handler1).not.toHaveBeenCalled()
    expect(handler2).toHaveBeenCalledWith('test', 1)
  })

  it('should handle events with no parameters', () => {
    const emitter = new TypedEventEmitter<TestEvents>()
    const handler = vi.fn()
    
    emitter.on('simple', handler)
    emitter.emit('simple')
    
    expect(handler).toHaveBeenCalledWith()
  })

  it('should not throw when emitting events with no handlers', () => {
    const emitter = new TypedEventEmitter<TestEvents>()
    
    expect(() => {
      emitter.emit('test-event', 'test', 1)
    }).not.toThrow()
  })

  it('should handle handler errors gracefully', () => {
    const emitter = new TypedEventEmitter<TestEvents>()
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    
    const throwingHandler = vi.fn(() => {
      throw new Error('Handler error')
    })
    const normalHandler = vi.fn()
    
    emitter.on('test-event', throwingHandler)
    emitter.on('test-event', normalHandler)
    
    emitter.emit('test-event', 'test', 1)
    
    expect(throwingHandler).toHaveBeenCalled()
    expect(normalHandler).toHaveBeenCalled()
    expect(consoleError).toHaveBeenCalledWith('Event handler error:', expect.any(Error))
    
    consoleError.mockRestore()
  })

  it('should remove all listeners', () => {
    const emitter = new TypedEventEmitter<TestEvents>()
    const handler1 = vi.fn()
    const handler2 = vi.fn()
    
    emitter.on('test-event', handler1)
    emitter.on('error', handler2)
    emitter.removeAllListeners()
    
    emitter.emit('test-event', 'test', 1)
    emitter.emit('error', new Error())
    
    expect(handler1).not.toHaveBeenCalled()
    expect(handler2).not.toHaveBeenCalled()
  })

  it('should clean up empty event lists', () => {
    const emitter = new TypedEventEmitter<TestEvents>()
    const handler = vi.fn()
    
    emitter.on('test-event', handler)
    emitter.off('test-event', handler)
    
    // Internal implementation detail: empty event lists should be cleaned up
    expect((emitter as any).listeners.has('test-event')).toBe(false)
  })

  it('should handle removing non-existent handlers gracefully', () => {
    const emitter = new TypedEventEmitter<TestEvents>()
    const handler = vi.fn()
    
    expect(() => {
      emitter.off('test-event', handler)
    }).not.toThrow()
  })
})