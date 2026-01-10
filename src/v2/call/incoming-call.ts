/**
 * IncomingCall - only has accept/reject methods
 */

import { Call } from './call';
import type { ConnectedCall } from './call';
import type { EndedCall } from './call';
import type { CallId, TraceId } from '../types/branded';
import { createTraceId } from '../types/branded';
import { rootReducer } from '../store/reducer';

export class IncomingCallImpl extends Call<'incoming'> {
  async accept(localStream: MediaStream): Promise<ConnectedCall> {
    const traceId: TraceId = createTraceId();

    this.store.dispatch(
      {
        type: 'call/accepted',
        traceId,
        callId: this.callId,
        timestamp_ms: Date.now(),
      },
      rootReducer
    );

    return new Promise((resolve) => {
      const unsubscribe = this.store.subscribe((update) => {
        if (
          update.current.call.type === 'connected' &&
          update.current.call.callId === this.callId
        ) {
          unsubscribe();
          resolve(new ConnectedCallImpl(this.callId, this.store));
        }
      });
    });
  }

  async reject(reason: string): Promise<EndedCall> {
    const traceId: TraceId = createTraceId();

    this.store.dispatch(
      {
        type: 'call/rejected',
        traceId,
        callId: this.callId,
        reason,
        timestamp_ms: Date.now(),
      },
      rootReducer
    );

    this.store.dispatch(
      {
        type: 'call/ended',
        traceId,
        callId: this.callId,
        reason: 'rejected',
        duration_ms: 0,
        timestamp_ms: Date.now(),
      },
      rootReducer
    );

    return new EndedCallImpl(this.callId, this.store);
  }
}

import { ConnectedCallImpl } from './connected-call';
import { EndedCallImpl } from './ended-call';
