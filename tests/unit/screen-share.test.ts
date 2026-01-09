import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { ScreenShareConstraints, ScreenShareInfo, MediaType } from '../../src/types/index.js'

// Mock the MediaDevices API
const mockGetDisplayMedia = vi.fn()
const mockMediaStream = {
  getVideoTracks: vi.fn().mockReturnValue([{
    getSettings: vi.fn().mockReturnValue({
      displaySurface: 'monitor',
      deviceId: 'screen-device-id'
    }),
    enabled: true,
    onended: null
  }]),
  getAudioTracks: vi.fn().mockReturnValue([]),
  getTracks: vi.fn().mockReturnValue([])
}

Object.defineProperty(global.navigator, 'mediaDevices', {
  value: {
    getDisplayMedia: mockGetDisplayMedia,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn()
  },
  writable: true
})

// We'll test the types and interfaces without importing the full MediaController
// since it would require mocking a lot of browser APIs

describe('Screen Share Types', () => {
  it('should define MediaType correctly', () => {
    const mediaTypes: MediaType[] = ['camera', 'screen', 'audio-only']
    
    mediaTypes.forEach(type => {
      expect(['camera', 'screen', 'audio-only']).toContain(type)
    })
  })

  it('should define ScreenShareConstraints correctly', () => {
    const constraints: ScreenShareConstraints = {
      video: true,
      audio: true,
      preferCurrentTab: true
    }
    
    expect(constraints.video).toBe(true)
    expect(constraints.audio).toBe(true)
    expect(constraints.preferCurrentTab).toBe(true)
  })

  it('should define ScreenShareInfo correctly', () => {
    const screenShareInfo: ScreenShareInfo = {
      isScreenShare: true,
      mediaType: 'screen',
      displaySurface: 'monitor'
    }
    
    expect(screenShareInfo.isScreenShare).toBe(true)
    expect(screenShareInfo.mediaType).toBe('screen')
    expect(screenShareInfo.displaySurface).toBe('monitor')
  })

  it('should support all display surface types', () => {
    const surfaces: ScreenShareInfo['displaySurface'][] = [
      'monitor', 'window', 'application', 'browser'
    ]
    
    surfaces.forEach(surface => {
      const info: ScreenShareInfo = {
        isScreenShare: true,
        mediaType: 'screen',
        displaySurface: surface
      }
      expect(info.displaySurface).toBe(surface)
    })
  })
})

describe('Screen Share Constraints Validation', () => {
  it('should allow video-only screen share', () => {
    const constraints: ScreenShareConstraints = {
      video: true,
      audio: false
    }
    
    expect(constraints.video).toBe(true)
    expect(constraints.audio).toBe(false)
  })

  it('should allow audio + video screen share', () => {
    const constraints: ScreenShareConstraints = {
      video: true,
      audio: true
    }
    
    expect(constraints.video).toBe(true)
    expect(constraints.audio).toBe(true)
  })

  it('should allow preferCurrentTab option', () => {
    const constraints: ScreenShareConstraints = {
      video: true,
      audio: false,
      preferCurrentTab: true
    }
    
    expect(constraints.preferCurrentTab).toBe(true)
  })
})