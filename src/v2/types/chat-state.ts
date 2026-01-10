/**
 * Chat state types
 */

import type { MessageId, PeerId } from './branded';

export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'failed';

export type ChatConnectionState = 'connecting' | 'open' | 'closing' | 'closed';

export interface ChatMessage {
  readonly id: MessageId;
  readonly senderId: PeerId;
  readonly content: string;
  readonly timestamp_ms: number;
  readonly status: MessageStatus;
}

export interface TypingInfo {
  readonly isTyping: boolean;
  readonly lastTypingAt: number | null;
}

export interface ChatState {
  readonly messages: readonly ChatMessage[];
  readonly unreadCount: number;
  readonly typing: TypingInfo;
  readonly connectionState: ChatConnectionState;
}

export const EMPTY_CHAT_STATE: ChatState = {
  messages: [],
  unreadCount: 0,
  typing: { isTyping: false, lastTypingAt: null },
  connectionState: 'closed',
};
