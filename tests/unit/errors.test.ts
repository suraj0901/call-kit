import { describe, it, expect } from 'vitest'
import { createMediaError, createCallError, createClientError, isResultOk, isResultError } from '../../src/errors.js'
import type { CallError, MediaError, ClientError, Result } from '../../src/types/index.js'

describe('createMediaError', () => {
  it('should handle NotAllowedError', () => {
    const domError = new DOMException('Permission denied', 'NotAllowedError')
    const error = createMediaError(domError)
    
    expect(error.type).toBe('permission-denied')
    expect((error as any).constraint).toBe('audio')
  })

  it('should handle NotFoundError', () => {
    const domError = new DOMException('Device not found', 'NotFoundError')
    const error = createMediaError(domError)
    
    expect(error.type).toBe('device-not-found')
    expect((error as any).deviceKind).toBe('audioinput')
  })

  it('should handle OverconstrainedError', () => {
    const domError = new DOMException('Constraints cannot be satisfied', 'OverconstrainedError')
    const error = createMediaError(domError)
    
    expect(error.type).toBe('media-error')
    expect((error as any).trackKind).toBe('audio')
    expect((error as any).reason).toBe('Constraints cannot be satisfied')
  })

  it('should handle NotReadableError', () => {
    const domError = new DOMException('Device in use', 'NotReadableError')
    const error = createMediaError(domError)
    
    expect(error.type).toBe('media-error')
    expect((error as any).reason).toBe('Device in use by another application')
  })

  it('should handle SecurityError', () => {
    const domError = new DOMException('Security error', 'SecurityError')
    const error = createMediaError(domError)
    
    expect(error.type).toBe('permission-denied')
    expect((error as any).constraint).toBe('audio')
  })

  it('should handle unknown DOMException', () => {
    const domError = new DOMException('Unknown error', 'UnknownError')
    const error = createMediaError(domError)
    
    expect(error.type).toBe('media-error')
    expect((error as any).reason).toBe('Unknown error')
  })

  it('should handle non-DOMException errors', () => {
    const genericError = new Error('Generic error')
    const error = createMediaError(genericError)
    
    expect(error.type).toBe('unknown')
    expect((error as any).originalError).toBe(genericError)
  })

  it('should handle non-Error objects', () => {
    const error = createMediaError('string error')
    
    expect(error.type).toBe('unknown')
    expect((error as any).originalError).toBeInstanceOf(Error)
  })
})

describe('createCallError', () => {
  it('should handle peer unavailable errors', () => {
    const peerError = new Error('peer-unavailable: Could not connect to peer')
    const error = createCallError(peerError, 'peer123')
    
    expect(error.type).toBe('peer-unavailable')
    expect((error as any).remotePeerId).toBe('peer123')
  })

  it('should handle timeout errors', () => {
    const timeoutError = new Error('timeout occurred')
    const error = createCallError(timeoutError, 'peer456')
    
    expect(error.type).toBe('timeout')
    expect((error as any).remotePeerId).toBe('peer456')
    expect((error as any).timeoutMs).toBe(30000)
  })

  it('should handle ICE connection errors', () => {
    const iceError = new Error('ICE connection failed')
    const error = createCallError(iceError)
    
    expect(error.type).toBe('connection-failed')
    expect((error as any).iceState).toBe('failed')
    expect((error as any).reason).toBe('ICE connection failed')
  })

  it('should handle generic signaling errors', () => {
    const signalingError = new Error('Signaling server error')
    const error = createCallError(signalingError)
    
    expect(error.type).toBe('signaling-error')
    expect((error as any).originalError).toBe(signalingError)
  })

  it('should handle non-Error objects', () => {
    const error = createCallError('string error')
    
    expect(error.type).toBe('unknown')
    expect((error as any).originalError).toBeInstanceOf(Error)
  })
})

describe('createClientError', () => {
  it('should handle Error objects', () => {
    const error = new Error('Client error')
    const clientError = createClientError(error)
    
    expect(clientError.type).toBe('signaling-error')
    expect(clientError.originalError).toBe(error)
  })

  it('should handle non-Error objects', () => {
    const clientError = createClientError('string error')
    
    expect(clientError.type).toBe('unknown')
    expect(clientError.originalError).toBeInstanceOf(Error)
  })
})

describe('Result helpers', () => {
  it('isResultOk should identify successful results', () => {
    const okResult: Result<string, Error> = { ok: true, value: 'success' }
    const errorResult: Result<string, Error> = { ok: false, error: new Error() }
    
    expect(isResultOk(okResult)).toBe(true)
    expect(isResultOk(errorResult)).toBe(false)
    
    if (isResultOk(okResult)) {
      expect(okResult.value).toBe('success')
    }
  })

  it('isResultError should identify error results', () => {
    const okResult: Result<string, Error> = { ok: true, value: 'success' }
    const errorResult: Result<string, Error> = { ok: false, error: new Error('failed') }
    
    expect(isResultError(okResult)).toBe(false)
    expect(isResultError(errorResult)).toBe(true)
    
    if (isResultError(errorResult)) {
      expect(errorResult.error.message).toBe('failed')
    }
  })
})