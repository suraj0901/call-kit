/**
 * OutgoingCall - can wait for answer or cancel
 */

import { Call } from './call';
import type { ConnectedCall, EndedCall } from './call';
import type { TraceId } from '../types/branded';
import { createTraceId } from '../types/branded';
import { rootReducer } from '../store/reducer';

export class OutgoingCallImpl extends Call<'outgoing'> {
  async waitForAnswer(options?: {
    timeout_ms?: number;
  }): Promise<ConnectedCall> {
    const timeout_ms = options?.timeout_ms ?? 30000;

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        unsubscribe();
        this.cancel().then(() => {
          reject(new Error('Call timeout'));
        });
      }, timeout_ms);

      const unsubscribe = this.store.subscribe((update) => {
        if (
          update.current.call.type === 'connected' &&
          update.current.call.callId === this.callId
        ) {
          clearTimeout(timer);
          unsubscribe();
          resolve(new ConnectedCallImpl(this.callId, this.store));
        } else if (
          update.current.call.type === 'ended' &&
          update.current.call.callId === this.callId
        ) {
          clearTimeout(timer);
          unsubscribe();
          reject(new Error(`Call ended: ${update.current.call.reason}`));
        }
      });
    });
  }

  async cancel(): Promise<EndedCall> {
    const traceId: TraceId = createTraceId();

    this.store.dispatch(
      {
        type: 'call/ended',
        traceId,
        callId: this.callId,
        reason: 'cancelled',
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
