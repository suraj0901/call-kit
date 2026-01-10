/**
 * Action types - all state changes happen via actions
 * Enables event sourcing, time-travel debugging, and action logging
 */

import type { CallId, PeerId, MessageId, DeviceId, TraceId } from './branded';
import type { EndReason, MediaType } from './state';
import type { ChatMessage } from './chat-state';

export type Action =
  | CallAction
  | MediaAction
  | ChatAction
  | DeviceAction;

export type CallAction =
  | {
      readonly type: 'call/initiated';
      readonly traceId: TraceId;
      readonly callId: CallId;
      readonly remotePeerId: PeerId;
      readonly timestamp_ms: number;
    }
  | {
      readonly type: 'call/received';
      readonly traceId: TraceId;
      readonly callId: CallId;
      readonly remotePeerId: PeerId;
      readonly timestamp_ms: number;
    }
  | {
      readonly type: 'call/accepted';
      readonly traceId: TraceId;
      readonly callId: CallId;
      readonly timestamp_ms: number;
    }
  | {
      readonly type: 'call/rejected';
      readonly traceId: TraceId;
      readonly callId: CallId;
      readonly reason: string;
      readonly timestamp_ms: number;
    }
  | {
      readonly type: 'call/connected';
      readonly traceId: TraceId;
      readonly callId: CallId;
      readonly remoteStream: MediaStream;
      readonly timestamp_ms: number;
    }
  | {
      readonly type: 'call/ended';
      readonly traceId: TraceId;
      readonly callId: CallId;
      readonly reason: EndReason;
      readonly duration_ms: number;
      readonly timestamp_ms: number;
    }
  | {
      readonly type: 'call/chat-enabled';
      readonly traceId: TraceId;
      readonly callId: CallId;
      readonly timestamp_ms: number;
    };

export type MediaAction =
  | {
      readonly type: 'media/audio-toggled';
      readonly traceId: TraceId;
      readonly enabled: boolean;
      readonly timestamp_ms: number;
    }
  | {
      readonly type: 'media/video-toggled';
      readonly traceId: TraceId;
      readonly enabled: boolean;
      readonly timestamp_ms: number;
    }
  | {
      readonly type: 'media/audio-device-changed';
      readonly traceId: TraceId;
      readonly deviceId: DeviceId;
      readonly timestamp_ms: number;
    }
  | {
      readonly type: 'media/video-device-changed';
      readonly traceId: TraceId;
      readonly deviceId: DeviceId;
      readonly timestamp_ms: number;
    }
  | {
      readonly type: 'media/screen-share-started';
      readonly traceId: TraceId;
      readonly timestamp_ms: number;
    }
  | {
      readonly type: 'media/screen-share-stopped';
      readonly traceId: TraceId;
      readonly timestamp_ms: number;
    }
  | {
      readonly type: 'media/type-changed';
      readonly traceId: TraceId;
      readonly mediaType: MediaType;
      readonly timestamp_ms: number;
    };

export type ChatAction =
  | {
      readonly type: 'chat/message-sent';
      readonly traceId: TraceId;
      readonly message: ChatMessage;
      readonly timestamp_ms: number;
    }
  | {
      readonly type: 'chat/message-received';
      readonly traceId: TraceId;
      readonly message: ChatMessage;
      readonly timestamp_ms: number;
    }
  | {
      readonly type: 'chat/typing-started';
      readonly traceId: TraceId;
      readonly timestamp_ms: number;
    }
  | {
      readonly type: 'chat/typing-stopped';
      readonly traceId: TraceId;
      readonly timestamp_ms: number;
    }
  | {
      readonly type: 'chat/marked-read';
      readonly traceId: TraceId;
      readonly timestamp_ms: number;
    };

export type DeviceAction = {
  readonly type: 'devices/list-updated';
  readonly traceId: TraceId;
  readonly devices: readonly DeviceInfo[];
  readonly timestamp_ms: number;
};

import type { DeviceInfo } from './state';
