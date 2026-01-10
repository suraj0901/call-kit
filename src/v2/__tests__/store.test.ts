/**
 * Store tests - verify state transitions and event sourcing
 */

import { Store } from '../store/store';
import { rootReducer } from '../store/reducer';
import { createInitialKitState } from '../types/kit-state';
import { createPeerId, createCallId, createTraceId } from '../types/branded';

describe('Store', () => {
  let store: Store;
  const peerId = createPeerId('test-peer');

  beforeEach(() => {
    const initialState = createInitialKitState(peerId);
    store = new Store(initialState);
  });

  afterEach(() => {
    store.destroy();
  });

  it('initializes with idle call state', () => {
    const state = store.getState();
    expect(state.call.type).toBe('idle');
    expect(state.peerId).toBe(peerId);
  });

  it('transitions to outgoing state when call initiated', () => {
    const callId = createCallId('call-1');
    const remotePeerId = createPeerId('remote-peer');

    store.dispatch(
      {
        type: 'call/initiated',
        traceId: createTraceId(),
        callId,
        remotePeerId,
        timestamp_ms: Date.now(),
      },
      rootReducer
    );

    const state = store.getState();
    expect(state.call.type).toBe('outgoing');
    if (state.call.type === 'outgoing') {
      expect(state.call.callId).toBe(callId);
      expect(state.call.remotePeerId).toBe(remotePeerId);
    }
  });

  it('notifies subscribers of state changes', (done) => {
    const callId = createCallId('call-1');

    store.subscribe((update) => {
      expect(update.previous.call.type).toBe('idle');
      expect(update.current.call.type).toBe('outgoing');
      expect(update.action.type).toBe('call/initiated');
      done();
    });

    store.dispatch(
      {
        type: 'call/initiated',
        traceId: createTraceId(),
        callId,
        remotePeerId: createPeerId('remote'),
        timestamp_ms: Date.now(),
      },
      rootReducer
    );
  });

  it('allows multiple subscribers', () => {
    let listener1Called = false;
    let listener2Called = false;

    store.subscribe(() => {
      listener1Called = true;
    });

    store.subscribe(() => {
      listener2Called = true;
    });

    store.dispatch(
      {
        type: 'media/audio-toggled',
        traceId: createTraceId(),
        enabled: true,
        timestamp_ms: Date.now(),
      },
      rootReducer
    );

    expect(listener1Called).toBe(true);
    expect(listener2Called).toBe(true);
  });

  it('allows unsubscribing', () => {
    let callCount = 0;

    const unsubscribe = store.subscribe(() => {
      callCount++;
    });

    store.dispatch(
      {
        type: 'media/audio-toggled',
        traceId: createTraceId(),
        enabled: true,
        timestamp_ms: Date.now(),
      },
      rootReducer
    );

    expect(callCount).toBe(1);

    unsubscribe();

    store.dispatch(
      {
        type: 'media/audio-toggled',
        traceId: createTraceId(),
        enabled: false,
        timestamp_ms: Date.now(),
      },
      rootReducer
    );

    expect(callCount).toBe(1);
  });
});
