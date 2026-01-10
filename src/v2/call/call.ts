/**
 * Type-safe Call with state as generic parameter
 * Makes illegal operations compile-time errors
 */

import type { CallId, PeerId } from '../types/branded';
import type { CallStateType } from '../types/state';
import type { Store } from '../store/store';

export class Call<S extends CallStateType> {
  constructor(
    protected readonly callId: CallId,
    protected readonly store: Store
  ) {}

  getCallId(): CallId {
    return this.callId;
  }

  getRemotePeerId(): PeerId {
    const state = this.store.getState().call;
    if (state.type === 'idle') {
      throw new Error('No active call');
    }
    return state.remotePeerId;
  }
}

export type IdleCall = Call<'idle'>;
export type OutgoingCall = Call<'outgoing'>;
export type IncomingCall = Call<'incoming'>;
export type ConnectingCall = Call<'connecting'>;
export type ConnectedCall = Call<'connected'>;
export type EndedCall = Call<'ended'>;
