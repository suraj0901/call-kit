export type MediaType = 'camera' | 'screen' | 'audio-only'

export interface ScreenShareConstraints {
  video: boolean
  audio: boolean // system audio
  preferCurrentTab?: boolean
}

export interface ScreenShareInfo {
  readonly isScreenShare: boolean
  readonly mediaType: MediaType
  readonly displaySurface?: 'monitor' | 'window' | 'application' | 'browser'
}