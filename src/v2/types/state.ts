/**
 * State types using discriminated unions
 * Makes illegal states unrepresentable
 */

import type { CallId, PeerId, MessageId, DeviceId } from './branded';

export type CallStateType = 'idle' | 'outgoing' | 'incoming' | 'connecting' | 'connected' | 'ended';

export type CallState =
  | { readonly type: 'idle' }
  | {
      readonly type: 'outgoing';
      readonly callId: CallId;
      readonly remotePeerId: PeerId;
      readonly startedAt: number;
    }
  | {
      readonly type: 'incoming';
      readonly callId: CallId;
      readonly remotePeerId: PeerId;
      readonly receivedAt: number;
    }
  | {
      readonly type: 'connecting';
      readonly callId: CallId;
      readonly remotePeerId: PeerId;
      readonly startedAt: number;
    }
  | {
      readonly type: 'connected';
      readonly callId: CallId;
      readonly remotePeerId: PeerId;
      readonly connectedAt: number;
      readonly remoteStream: MediaStream;
      readonly chatEnabled: boolean;
    }
  | {
      readonly type: 'ended';
      readonly callId: CallId;
      readonly remotePeerId: PeerId;
      readonly reason: EndReason;
      readonly endedAt: number;
      readonly duration_ms?: number;
    };

export type EndReason =
  | 'completed'
  | 'rejected'
  | 'cancelled'
  | 'timeout'
  | 'error'
  | 'remote-hangup';

export type MediaType = 'camera' | 'screen' | 'audio-only';

export interface AudioState {
  readonly enabled: boolean;
  readonly deviceId: DeviceId | null;
}

export interface VideoState {
  readonly enabled: boolean;
  readonly deviceId: DeviceId | null;
}

export interface MediaState {
  readonly audio: AudioState;
  readonly video: VideoState;
  readonly mediaType: MediaType;
  readonly screenSharing: boolean;
  readonly localStream: MediaStream | null;
}

export interface DeviceInfo {
  readonly deviceId: DeviceId;
  readonly kind: 'audioinput' | 'videoinput' | 'audiooutput';
  readonly label: string;
}
