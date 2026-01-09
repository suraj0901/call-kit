import type { DeviceKind } from './errors.js'
import type { MediaType, ScreenShareInfo } from './screen-share.js'

export interface LocalMedia {
  readonly stream: MediaStream
  readonly audioEnabled: boolean
  readonly videoEnabled: boolean
  readonly audioDeviceId?: string
  readonly videoDeviceId?: string
  readonly mediaType: MediaType
  readonly screenShareInfo?: ScreenShareInfo
}

export interface DeviceInfo {
  readonly deviceId: string
  readonly label: string
  readonly kind: DeviceKind
}

export interface MediaConstraints {
  audio: boolean | MediaTrackConstraints
  video: boolean | MediaTrackConstraints
}