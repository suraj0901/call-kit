import type { CallError, MediaError, ClientError } from './types/index.js'

export function createMediaError(error: unknown): MediaError {
  if (error instanceof DOMException) {
    switch (error.name) {
      case 'NotAllowedError':
        return { type: 'permission-denied', constraint: 'audio' }
      case 'NotFoundError':
        return { type: 'device-not-found', deviceKind: 'audioinput' }
      case 'OverconstrainedError':
        return { type: 'media-error', trackKind: 'audio', reason: error.message }
      case 'NotReadableError':
        return { type: 'media-error', trackKind: 'audio', reason: 'Device in use by another application' }
      case 'SecurityError':
        return { type: 'permission-denied', constraint: 'audio' }
      default:
        return { type: 'media-error', trackKind: 'audio', reason: error.message }
    }
  }

  return {
    type: 'unknown',
    originalError: error instanceof Error ? error : new Error(String(error))
  }
}

export function createCallError(error: unknown, context?: string): CallError {
  if (error instanceof Error) {
    // Common PeerJS errors
    if (error.message.includes('peer-unavailable') || error.message.includes('Could not connect to peer')) {
      return { type: 'peer-unavailable', remotePeerId: context || 'unknown' }
    }
    
    if (error.message.includes('timeout') || error.message.includes('Timeout')) {
      return { 
        type: 'timeout', 
        remotePeerId: context || 'unknown', 
        timeoutMs: 30000 
      }
    }

    if (error.message.includes('connection failed') || error.message.includes('ICE')) {
      return {
        type: 'connection-failed',
        iceState: 'failed',
        reason: error.message
      }
    }

    return { type: 'signaling-error', originalError: error }
  }

  return {
    type: 'unknown',
    originalError: error instanceof Error ? error : new Error(String(error))
  }
}

export function createClientError(error: unknown): ClientError {
  if (error instanceof Error) {
    return { type: 'signaling-error', originalError: error }
  }

  return {
    type: 'unknown',
    originalError: error instanceof Error ? error : new Error(String(error))
  }
}

export function isResultOk<T, E>(result: { ok: boolean }): result is { ok: true; value: T } {
  return result.ok
}

export function isResultError<T, E>(result: { ok: boolean }): result is { ok: false; error: E } {
  return !result.ok
}