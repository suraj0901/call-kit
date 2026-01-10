/**
 * EndedCall - read-only information about ended call
 */

import { Call } from './call';
import type { EndReason } from '../types/state';

export class EndedCallImpl extends Call<'ended'> {
  getReason(): EndReason {
    const state = this.store.getState().call;
    if (state.type !== 'ended') {
      throw new Error('Call is not ended');
    }
    return state.reason;
  }

  getDuration(): number | undefined {
    const state = this.store.getState().call;
    if (state.type !== 'ended') {
      throw new Error('Call is not ended');
    }
    return state.duration_ms;
  }
}
