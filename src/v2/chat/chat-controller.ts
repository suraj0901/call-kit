/**
 * ChatController - simplified chat interface
 */

import type { Store } from '../store/store';
import type { MessageId, TraceId } from '../types/branded';
import { createMessageId, createTraceId } from '../types/branded';
import type { ChatState, ChatMessage } from '../types/chat-state';
import { rootReducer } from '../store/reducer';

export class ChatController {
  constructor(private readonly store: Store) {}

  async send(content: string): Promise<MessageId> {
    const messageId = createMessageId(`msg-${Date.now()}-${Math.random()}`);
    const state = this.store.getState();

    const message: ChatMessage = {
      id: messageId,
      senderId: state.peerId,
      content,
      timestamp_ms: Date.now(),
      status: 'sending',
    };

    this.dispatchAction({
      type: 'chat/message-sent',
      traceId: createTraceId(),
      message,
      timestamp_ms: Date.now(),
    });

    return messageId;
  }

  getMessages(): readonly ChatMessage[] {
    const chat = this.store.getState().chat;
    return chat?.messages ?? [];
  }

  getUnreadCount(): number {
    const chat = this.store.getState().chat;
    return chat?.unreadCount ?? 0;
  }

  markAsRead(): void {
    this.dispatchAction({
      type: 'chat/marked-read',
      traceId: createTraceId(),
      timestamp_ms: Date.now(),
    });
  }

  startTyping(): void {
    this.dispatchAction({
      type: 'chat/typing-started',
      traceId: createTraceId(),
      timestamp_ms: Date.now(),
    });
  }

  stopTyping(): void {
    this.dispatchAction({
      type: 'chat/typing-stopped',
      traceId: createTraceId(),
      timestamp_ms: Date.now(),
    });
  }

  getState(): ChatState | null {
    return this.store.getState().chat;
  }

  private dispatchAction(action: any): void {
    this.store.dispatch(action, rootReducer);
  }
}
