import type { CallState } from './call-state.js'
import type { CallError, ClientError } from './errors.js'
import type { DeviceInfo } from './media.js'

export type SignalingState = 'connecting' | 'connected' | 'disconnected' | 'destroyed'

export interface CallClientEvents {
  'incoming-call': (call: any) => void // Use any to avoid circular import
  'error': (error: ClientError) => void
  'signaling-state-changed': (state: SignalingState) => void
  [K: string]: (...args: any[]) => void
}

export interface CallEvents {
  'state-changed': (state: CallState) => void
  'remote-track-added': (track: MediaStreamTrack) => void
  'remote-track-removed': (track: MediaStreamTrack) => void
  'screen-share-started': (track: MediaStreamTrack) => void
  'screen-share-stopped': () => void
  'remote-screen-share-started': (track: MediaStreamTrack) => void
  'remote-screen-share-stopped': () => void
  'error': (error: CallError) => void
  [K: string]: (...args: any[]) => void
}

export interface MediaControllerEvents {
  'device-changed': (devices: DeviceInfo[]) => void
  'screen-share-ended': () => void
  'media-type-changed': (mediaType: any) => void // avoid circular import
  [K: string]: (...args: any[]) => void
}

export type EventHandler<T> = T extends (...args: infer Args) => void ? (...args: Args) => void : never