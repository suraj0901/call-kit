import { describe, it, expect } from 'vitest'
import type { CallState, CallEndReason } from '../../src/types/call-state.js'

describe('CallState', () => {
  it('should handle idle state', () => {
    const state: CallState = { type: 'idle' }
    expect(state.type).toBe('idle')
  })

  it('should handle outgoing state', () => {
    const state: CallState = {
      type: 'outgoing',
      remotePeerId: 'peer123',
      startedAt: Date.now()
    }
    expect(state.type).toBe('outgoing')
    expect(state.remotePeerId).toBe('peer123')
    expect(state.startedAt).toBeTypeOf('number')
  })

  it('should handle incoming state', () => {
    const state: CallState = {
      type: 'incoming',
      remotePeerId: 'peer456',
      receivedAt: Date.now()
    }
    expect(state.type).toBe('incoming')
    expect(state.remotePeerId).toBe('peer456')
    expect(state.receivedAt).toBeTypeOf('number')
  })

  it('should handle connecting state', () => {
    const state: CallState = {
      type: 'connecting',
      remotePeerId: 'peer789'
    }
    expect(state.type).toBe('connecting')
    expect(state.remotePeerId).toBe('peer789')
  })

  it('should handle connected state', () => {
    const mockStream = new MediaStream()
    const state: CallState = {
      type: 'connected',
      remotePeerId: 'peer000',
      connectedAt: Date.now(),
      remoteStream: mockStream
    }
    expect(state.type).toBe('connected')
    expect(state.remotePeerId).toBe('peer000')
    expect(state.connectedAt).toBeTypeOf('number')
    expect(state.remoteStream).toBe(mockStream)
  })

  it('should handle ended state', () => {
    const state: CallState = {
      type: 'ended',
      remotePeerId: 'peer111',
      reason: 'completed',
      endedAt: Date.now(),
      duration: 5000
    }
    expect(state.type).toBe('ended')
    expect(state.remotePeerId).toBe('peer111')
    expect(state.reason).toBe('completed')
    expect(state.endedAt).toBeTypeOf('number')
    expect(state.duration).toBe(5000)
  })

  it('should handle all end reasons', () => {
    const reasons: CallEndReason[] = ['completed', 'rejected', 'cancelled', 'timeout', 'failed']
    
    reasons.forEach(reason => {
      const state: CallState = {
        type: 'ended',
        remotePeerId: 'test',
        reason,
        endedAt: Date.now()
      }
      expect(state.reason).toBe(reason)
    })
  })
})

describe('CallState type discrimination', () => {
  it('should allow type discrimination with switch statements', () => {
    const states: CallState[] = [
      { type: 'idle' },
      { type: 'outgoing', remotePeerId: 'peer1', startedAt: 123 },
      { type: 'incoming', remotePeerId: 'peer2', receivedAt: 456 },
      { type: 'connecting', remotePeerId: 'peer3' },
      { type: 'connected', remotePeerId: 'peer4', connectedAt: 789, remoteStream: new MediaStream() },
      { type: 'ended', remotePeerId: 'peer5', reason: 'completed', endedAt: 999 }
    ]

    states.forEach(state => {
      switch (state.type) {
        case 'idle':
          // idle state has no additional properties
          expect(Object.keys(state)).toEqual(['type'])
          break
        case 'outgoing':
          expect(state.remotePeerId).toBeTypeOf('string')
          expect(state.startedAt).toBeTypeOf('number')
          break
        case 'incoming':
          expect(state.remotePeerId).toBeTypeOf('string')
          expect(state.receivedAt).toBeTypeOf('number')
          break
        case 'connecting':
          expect(state.remotePeerId).toBeTypeOf('string')
          break
        case 'connected':
          expect(state.remotePeerId).toBeTypeOf('string')
          expect(state.connectedAt).toBeTypeOf('number')
          expect(state.remoteStream).toBeInstanceOf(MediaStream)
          break
        case 'ended':
          expect(state.remotePeerId).toBeTypeOf('string')
          expect(state.reason).toBeTypeOf('string')
          expect(state.endedAt).toBeTypeOf('number')
          break
        default:
          // TypeScript should prevent this
          expect.fail('Unknown state type')
      }
    })
  })
})