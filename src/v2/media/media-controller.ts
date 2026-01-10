/**
 * Simplified MediaController with reactive state
 * All state changes go through the store
 */

import type { Store } from '../store/store';
import type { DeviceId, TraceId } from '../types/branded';
import { createTraceId, createDeviceId } from '../types/branded';
import type { MediaState, DeviceInfo } from '../types/state';
import type { Result } from '../types/result';
import { success, failure, wrapAsync } from '../types/result';
import { rootReducer } from '../store/reducer';

export class MediaController {
  constructor(private readonly store: Store) {
    this.setupDeviceChangeListener();
  }

  async acquire(constraints: MediaStreamConstraints): Promise<Result<MediaStream, Error>> {
    const result = await wrapAsync(navigator.mediaDevices.getUserMedia(constraints));

    if (result.ok) {
      this.updateMediaState(result.value, constraints);
    }

    return result;
  }

  async acquireScreen(): Promise<Result<MediaStream, Error>> {
    const result = await wrapAsync(
      navigator.mediaDevices.getDisplayMedia({ video: true })
    );

    if (result.ok) {
      this.dispatchAction({
        type: 'media/screen-share-started',
        traceId: createTraceId(),
        timestamp_ms: Date.now(),
      });

      result.value.getVideoTracks()[0].addEventListener('ended', () => {
        this.dispatchAction({
          type: 'media/screen-share-stopped',
          traceId: createTraceId(),
          timestamp_ms: Date.now(),
        });
      });
    }

    return result;
  }

  async setAudioEnabled(enabled: boolean): Promise<void> {
    const state = this.store.getState().media;

    if (state.localStream) {
      state.localStream.getAudioTracks().forEach((track) => {
        track.enabled = enabled;
      });
    }

    this.dispatchAction({
      type: 'media/audio-toggled',
      traceId: createTraceId(),
      enabled,
      timestamp_ms: Date.now(),
    });
  }

  async setVideoEnabled(enabled: boolean): Promise<void> {
    const state = this.store.getState().media;

    if (state.localStream) {
      state.localStream.getVideoTracks().forEach((track) => {
        track.enabled = enabled;
      });
    }

    this.dispatchAction({
      type: 'media/video-toggled',
      traceId: createTraceId(),
      enabled,
      timestamp_ms: Date.now(),
    });
  }

  async useAudioDevice(deviceId: string): Promise<void> {
    this.dispatchAction({
      type: 'media/audio-device-changed',
      traceId: createTraceId(),
      deviceId: createDeviceId(deviceId),
      timestamp_ms: Date.now(),
    });
  }

  async useVideoDevice(deviceId: string): Promise<void> {
    this.dispatchAction({
      type: 'media/video-device-changed',
      traceId: createTraceId(),
      deviceId: createDeviceId(deviceId),
      timestamp_ms: Date.now(),
    });
  }

  getState(): MediaState {
    return this.store.getState().media;
  }

  getDevices(): readonly DeviceInfo[] {
    return this.store.getState().devices;
  }

  private updateMediaState(
    stream: MediaStream,
    constraints: MediaStreamConstraints
  ): void {
    const audioEnabled = !!constraints.audio;
    const videoEnabled = !!constraints.video;

    if (audioEnabled) {
      this.setAudioEnabled(true);
    }

    if (videoEnabled) {
      this.setVideoEnabled(true);
    }
  }

  private setupDeviceChangeListener(): void {
    navigator.mediaDevices.addEventListener('devicechange', async () => {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const deviceInfos = devices.map((d) => ({
        deviceId: createDeviceId(d.deviceId),
        kind: d.kind as 'audioinput' | 'videoinput' | 'audiooutput',
        label: d.label,
      }));

      this.dispatchAction({
        type: 'devices/list-updated',
        traceId: createTraceId(),
        devices: deviceInfos,
        timestamp_ms: Date.now(),
      });
    });
  }

  private dispatchAction(action: any): void {
    this.store.dispatch(action, rootReducer);
  }
}