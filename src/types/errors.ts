export type MediaConstraintType = 'audio' | 'video'
export type DeviceKind = 'audioinput' | 'videoinput' | 'audiooutput'
export type TrackKind = 'audio' | 'video'
export type IceConnectionState = 'new' | 'checking' | 'connected' | 'completed' | 'failed' | 'disconnected' | 'closed'

export type CallError = 
  | {
      type: 'permission-denied'
      constraint: MediaConstraintType
    }
  | {
      type: 'device-not-found'
      deviceKind: DeviceKind
      deviceId?: string
    }
  | {
      type: 'peer-unavailable'
      remotePeerId: string
    }
  | {
      type: 'connection-failed'
      iceState: IceConnectionState
      reason?: string
    }
  | {
      type: 'signaling-error'
      originalError: Error
    }
  | {
      type: 'media-error'
      trackKind: TrackKind
      reason: string
    }
  | {
      type: 'timeout'
      remotePeerId: string
      timeoutMs: number
    }
  | {
      type: 'unknown'
      originalError: Error
    }

export type ClientError = Extract<CallError, { type: 'signaling-error' | 'unknown' }>

export type MediaError = Extract<CallError, { 
  type: 'permission-denied' | 'device-not-found' | 'media-error' | 'unknown' 
}>

export type Result<T, E> = 
  | { ok: true; value: T }
  | { ok: false; error: E }