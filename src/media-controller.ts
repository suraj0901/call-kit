import type { 
  LocalMedia, 
  DeviceInfo, 
  MediaConstraints, 
  MediaError, 
  Result,
  MediaControllerEvents,
  ScreenShareConstraints,
  MediaType,
  ScreenShareInfo
} from './types/index.js'
import { TypedEventEmitter } from './event-emitter.js'
import { createMediaError } from './errors.js'
import { Logger } from './logger.js'

export class MediaController extends TypedEventEmitter<MediaControllerEvents> {
  private localMedia: LocalMedia | null = null
  private deviceChangeHandler: (() => void) | null = null
  private readonly logger: Logger

  constructor(debug = false) {
    super()
    this.logger = new Logger('MediaController', debug)
  }

  async acquire(constraints: MediaConstraints): Promise<Result<LocalMedia, MediaError>> {
    try {
      const stream = await navigator.mediaDevices.getUserMedia(constraints)
      
      const audioTrack = stream.getAudioTracks()[0]
      const videoTrack = stream.getVideoTracks()[0]

      this.localMedia = {
        stream,
        audioEnabled: audioTrack?.enabled ?? false,
        videoEnabled: videoTrack?.enabled ?? false,
        mediaType: 'camera',
        ...(audioTrack?.getSettings().deviceId && { audioDeviceId: audioTrack.getSettings().deviceId }),
        ...(videoTrack?.getSettings().deviceId && { videoDeviceId: videoTrack.getSettings().deviceId })
      }

      // Set up device change listener
      this.setupDeviceChangeListener()

      this.logger.log('Media acquired successfully', { 
        audio: !!audioTrack, 
        video: !!videoTrack 
      })

      return { ok: true, value: this.localMedia }
    } catch (error) {
      this.logger.error('Failed to acquire media', error)
      return { ok: false, error: createMediaError(error) }
    }
  }

  async acquireScreen(constraints: ScreenShareConstraints): Promise<Result<LocalMedia, MediaError>> {
    try {
      if (!navigator.mediaDevices.getDisplayMedia) {
        return {
          ok: false,
          error: { type: 'media-error', trackKind: 'video', reason: 'Screen sharing not supported in this browser' }
        }
      }

      const mediaConstraints = {
        video: constraints.video,
        audio: constraints.audio
      }

      const stream = await navigator.mediaDevices.getDisplayMedia(mediaConstraints)
      
      const audioTrack = stream.getAudioTracks()[0]
      const videoTrack = stream.getVideoTracks()[0]

      // Detect screen share info
      const screenShareInfo: ScreenShareInfo = {
        isScreenShare: true,
        mediaType: 'screen',
        displaySurface: videoTrack?.getSettings().displaySurface as any
      }

      this.localMedia = {
        stream,
        audioEnabled: audioTrack?.enabled ?? false,
        videoEnabled: videoTrack?.enabled ?? false,
        mediaType: 'screen',
        screenShareInfo,
        ...(audioTrack?.getSettings().deviceId && { audioDeviceId: audioTrack.getSettings().deviceId }),
        ...(videoTrack?.getSettings().deviceId && { videoDeviceId: videoTrack.getSettings().deviceId })
      }

      // Listen for screen share end
      if (videoTrack) {
        videoTrack.onended = () => {
          this.logger.log('Screen share ended by user')
          this.emit('screen-share-ended')
        }
      }

      this.logger.log('Screen share acquired successfully', { 
        audio: !!audioTrack, 
        video: !!videoTrack,
        displaySurface: screenShareInfo.displaySurface
      })

      this.emit('media-type-changed', 'screen')
      return { ok: true, value: this.localMedia }
    } catch (error) {
      this.logger.error('Failed to acquire screen share', error)
      return { ok: false, error: createMediaError(error) }
    }
  }

  async switchToCamera(constraints?: MediaConstraints): Promise<Result<LocalMedia, MediaError>> {
    const cameraConstraints = constraints || { audio: true, video: true }
    const result = await this.acquire(cameraConstraints)
    
    if (result.ok) {
      this.emit('media-type-changed', 'camera')
    }
    
    return result
  }

  switchToScreen(constraints?: ScreenShareConstraints): Promise<Result<LocalMedia, MediaError>> {
    const screenConstraints = constraints || { audio: false, video: true }
    return this.acquireScreen(screenConstraints)
  }

  getCurrentMediaType(): MediaType {
    return this.localMedia?.mediaType ?? 'audio-only'
  }

  isScreenSharing(): boolean {
    return this.localMedia?.mediaType === 'screen'
  }

  release(): void {
    if (this.localMedia) {
      this.localMedia.stream.getTracks().forEach(track => track.stop())
      this.logger.log('Released media tracks')
      this.localMedia = null
    }

    this.cleanupDeviceChangeListener()
  }

  getLocalMedia(): LocalMedia | null {
    return this.localMedia
  }

  async getDevices(): Promise<DeviceInfo[]> {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices()
      return devices
        .filter(device => device.kind === 'audioinput' || device.kind === 'videoinput' || device.kind === 'audiooutput')
        .map(device => ({
          deviceId: device.deviceId,
          label: device.label,
          kind: device.kind as DeviceInfo['kind']
        }))
    } catch {
      return []
    }
  }

  muteAudio(): void {
    if (this.localMedia) {
      const audioTrack = this.localMedia.stream.getAudioTracks()[0]
      if (audioTrack) {
        audioTrack.enabled = false
        this.updateLocalMediaState({ audioEnabled: false })
      }
    }
  }

  unmuteAudio(): void {
    if (this.localMedia) {
      const audioTrack = this.localMedia.stream.getAudioTracks()[0]
      if (audioTrack) {
        audioTrack.enabled = true
        this.updateLocalMediaState({ audioEnabled: true })
      }
    }
  }

  enableVideo(): void {
    if (this.localMedia) {
      const videoTrack = this.localMedia.stream.getVideoTracks()[0]
      if (videoTrack) {
        videoTrack.enabled = true
        this.updateLocalMediaState({ videoEnabled: true })
      }
    }
  }

  disableVideo(): void {
    if (this.localMedia) {
      const videoTrack = this.localMedia.stream.getVideoTracks()[0]
      if (videoTrack) {
        videoTrack.enabled = false
        this.updateLocalMediaState({ videoEnabled: false })
      }
    }
  }

  async setAudioDevice(deviceId: string): Promise<Result<void, MediaError>> {
    if (!this.localMedia) {
      return { 
        ok: false, 
        error: { type: 'media-error', trackKind: 'audio', reason: 'No active media stream' } 
      }
    }

    try {
      const constraints: MediaStreamConstraints = {
        audio: { deviceId: { exact: deviceId } },
        video: false
      }

      const newStream = await navigator.mediaDevices.getUserMedia(constraints)
      const newAudioTrack = newStream.getAudioTracks()[0]
      
      if (!newAudioTrack) {
        return { 
          ok: false, 
          error: { type: 'device-not-found', deviceKind: 'audioinput', ...(deviceId && { deviceId }) } 
        }
      }

      // Replace the audio track in the existing stream
      const oldAudioTrack = this.localMedia.stream.getAudioTracks()[0]
      if (oldAudioTrack) {
        this.localMedia.stream.removeTrack(oldAudioTrack)
        oldAudioTrack.stop()
      }

      this.localMedia.stream.addTrack(newAudioTrack)
      const newDeviceId = newAudioTrack.getSettings().deviceId
      this.updateLocalMediaState({ 
        ...(newDeviceId && { audioDeviceId: newDeviceId }),
        audioEnabled: newAudioTrack.enabled
      })

      this.logger.log('Audio device changed successfully', { deviceId })
      return { ok: true, value: undefined }
    } catch (error) {
      this.logger.error('Failed to set audio device', error)
      return { ok: false, error: createMediaError(error) }
    }
  }

  async setVideoDevice(deviceId: string): Promise<Result<void, MediaError>> {
    if (!this.localMedia) {
      return { 
        ok: false, 
        error: { type: 'media-error', trackKind: 'video', reason: 'No active media stream' } 
      }
    }

    try {
      const constraints: MediaStreamConstraints = {
        audio: false,
        video: { deviceId: { exact: deviceId } }
      }

      const newStream = await navigator.mediaDevices.getUserMedia(constraints)
      const newVideoTrack = newStream.getVideoTracks()[0]
      
      if (!newVideoTrack) {
        return { 
          ok: false, 
          error: { type: 'device-not-found', deviceKind: 'videoinput', ...(deviceId && { deviceId }) } 
        }
      }

      // Replace the video track in the existing stream
      const oldVideoTrack = this.localMedia.stream.getVideoTracks()[0]
      if (oldVideoTrack) {
        this.localMedia.stream.removeTrack(oldVideoTrack)
        oldVideoTrack.stop()
      }

      this.localMedia.stream.addTrack(newVideoTrack)
      const newDeviceId = newVideoTrack.getSettings().deviceId
      this.updateLocalMediaState({ 
        ...(newDeviceId && { videoDeviceId: newDeviceId }),
        videoEnabled: newVideoTrack.enabled
      })

      this.logger.log('Video device changed successfully', { deviceId })
      return { ok: true, value: undefined }
    } catch (error) {
      this.logger.error('Failed to set video device', error)
      return { ok: false, error: createMediaError(error) }
    }
  }

  private setupDeviceChangeListener(): void {
    this.cleanupDeviceChangeListener()
    
    this.deviceChangeHandler = async (): Promise<void> => {
      const devices = await this.getDevices()
      this.emit('device-changed', devices)
    }

    navigator.mediaDevices.addEventListener('devicechange', this.deviceChangeHandler)
  }

  private cleanupDeviceChangeListener(): void {
    if (this.deviceChangeHandler) {
      navigator.mediaDevices.removeEventListener('devicechange', this.deviceChangeHandler)
      this.deviceChangeHandler = null
    }
  }

  private updateLocalMediaState(updates: Partial<LocalMedia>): void {
    if (this.localMedia) {
      this.localMedia = { ...this.localMedia, ...updates } as LocalMedia
    }
  }

}

export function createMediaController(debug = false): MediaController {
  return new MediaController(debug)
}