/**
 * State reducer - pure function that transitions state based on actions
 */

import type { KitState } from '../types/kit-state';
import type { Action } from '../types/action';
import { EMPTY_CHAT_STATE } from '../types/chat-state';

export function rootReducer(state: KitState, action: Action): KitState {
  switch (action.type) {
    case 'call/initiated':
      return {
        ...state,
        call: {
          type: 'outgoing',
          callId: action.callId,
          remotePeerId: action.remotePeerId,
          startedAt: action.timestamp_ms,
        },
      };

    case 'call/received':
      return {
        ...state,
        call: {
          type: 'incoming',
          callId: action.callId,
          remotePeerId: action.remotePeerId,
          receivedAt: action.timestamp_ms,
        },
      };

    case 'call/accepted':
      if (state.call.type !== 'incoming') return state;
      return {
        ...state,
        call: {
          type: 'connecting',
          callId: action.callId,
          remotePeerId: state.call.remotePeerId,
          startedAt: action.timestamp_ms,
        },
      };

    case 'call/connected':
      if (state.call.type !== 'connecting' && state.call.type !== 'outgoing') {
        return state;
      }
      return {
        ...state,
        call: {
          type: 'connected',
          callId: action.callId,
          remotePeerId: state.call.remotePeerId,
          connectedAt: action.timestamp_ms,
          remoteStream: action.remoteStream,
          chatEnabled: false,
        },
      };

    case 'call/ended':
      if (state.call.type === 'idle' || state.call.type === 'ended') {
        return state;
      }
      return {
        ...state,
        call: {
          type: 'ended',
          callId: action.callId,
          remotePeerId: state.call.remotePeerId,
          reason: action.reason,
          endedAt: action.timestamp_ms,
          duration_ms: action.duration_ms,
        },
        chat: null,
      };

    case 'call/chat-enabled':
      if (state.call.type !== 'connected') return state;
      return {
        ...state,
        call: { ...state.call, chatEnabled: true },
        chat: EMPTY_CHAT_STATE,
      };

    case 'media/audio-toggled':
      return {
        ...state,
        media: {
          ...state.media,
          audio: { ...state.media.audio, enabled: action.enabled },
        },
      };

    case 'media/video-toggled':
      return {
        ...state,
        media: {
          ...state.media,
          video: { ...state.media.video, enabled: action.enabled },
        },
      };

    case 'media/audio-device-changed':
      return {
        ...state,
        media: {
          ...state.media,
          audio: { ...state.media.audio, deviceId: action.deviceId },
        },
      };

    case 'media/video-device-changed':
      return {
        ...state,
        media: {
          ...state.media,
          video: { ...state.media.video, deviceId: action.deviceId },
        },
      };

    case 'media/screen-share-started':
      return {
        ...state,
        media: { ...state.media, screenSharing: true, mediaType: 'screen' },
      };

    case 'media/screen-share-stopped':
      return {
        ...state,
        media: { ...state.media, screenSharing: false, mediaType: 'camera' },
      };

    case 'devices/list-updated':
      return { ...state, devices: action.devices };

    case 'chat/message-sent':
    case 'chat/message-received':
      if (!state.chat) return state;
      return {
        ...state,
        chat: {
          ...state.chat,
          messages: [...state.chat.messages, action.message],
          unreadCount:
            action.type === 'chat/message-received'
              ? state.chat.unreadCount + 1
              : state.chat.unreadCount,
        },
      };

    case 'chat/marked-read':
      if (!state.chat) return state;
      return { ...state, chat: { ...state.chat, unreadCount: 0 } };

    case 'chat/typing-started':
      if (!state.chat) return state;
      return {
        ...state,
        chat: {
          ...state.chat,
          typing: { isTyping: true, lastTypingAt: action.timestamp_ms },
        },
      };

    case 'chat/typing-stopped':
      if (!state.chat) return state;
      return {
        ...state,
        chat: { ...state.chat, typing: { isTyping: false, lastTypingAt: null } },
      };

    default:
      return state;
  }
}
