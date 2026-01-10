/**
 * Global kit state - single source of truth
 */

import type { PeerId } from './branded';
import type { CallState } from './state';
import type { MediaState, DeviceInfo } from './state';
import type { ChatState } from './chat-state';

export interface KitState {
  readonly peerId: PeerId;
  readonly call: CallState;
  readonly media: MediaState;
  readonly chat: ChatState | null;
  readonly devices: readonly DeviceInfo[];
}

export function createInitialKitState(peerId: PeerId): KitState {
  return {
    peerId,
    call: { type: 'idle' },
    media: {
      audio: { enabled: false, deviceId: null },
      video: { enabled: false, deviceId: null },
      mediaType: 'audio-only',
      screenSharing: false,
      localStream: null,
    },
    chat: null,
    devices: [],
  };
}
