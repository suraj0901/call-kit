/**
 * ConnectedCall - has hangup, chat, media control methods
 */

import { Call } from './call';
import type { EndedCall } from './call';
import type { CallId, TraceId } from '../types/branded';
import { createTraceId } from '../types/branded';
import { rootReducer } from '../store/reducer';
import type { ChatController } from '../chat/chat-controller';

export class ConnectedCallImpl extends Call<'connected'> {
  async hangup(): Promise<EndedCall> {
    const traceId: TraceId = createTraceId();
    const state = this.store.getState().call;

    if (state.type !== 'connected') {
      throw new Error('Call is not connected');
    }

    const duration_ms = Date.now() - state.connectedAt;

    this.store.dispatch(
      {
        type: 'call/ended',
        traceId,
        callId: this.callId,
        reason: 'completed',
        duration_ms,
        timestamp_ms: Date.now(),
      },
      rootReducer
    );

    return new EndedCallImpl(this.callId, this.store);
  }

  async enableChat(): Promise<ConnectedCallWithChat> {
    const traceId: TraceId = createTraceId();

    this.store.dispatch(
      {
        type: 'call/chat-enabled',
        traceId,
        callId: this.callId,
        timestamp_ms: Date.now(),
      },
      rootReducer
    );

    return new ConnectedCallWithChat(this.callId, this.store);
  }

  getRemoteStream(): MediaStream {
    const state = this.store.getState().call;
    if (state.type !== 'connected') {
      throw new Error('Call is not connected');
    }
    return state.remoteStream;
  }
}

export class ConnectedCallWithChat extends ConnectedCallImpl {
  private chatController: ChatController | null = null;

  getChat(): ChatController {
    if (!this.chatController) {
      throw new Error('Chat controller not initialized');
    }
    return this.chatController;
  }
}

import { EndedCallImpl } from './ended-call';
