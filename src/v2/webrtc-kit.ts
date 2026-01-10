/**
 * WebRTCKit - Main entry point
 * Single API surface for all WebRTC operations
 */

import type { PeerId, CallId } from './types/branded';
import { createPeerId, createCallId } from './types/branded';
import type { KitState } from './types/kit-state';
import { createInitialKitState } from './types/kit-state';
import type { Result } from './types/result';
import { success, failure } from './types/result';
import { Store } from './store/store';
import type { StateListener, ActionListener } from './store/store';
import { MediaController } from './media/media-controller';
import { OutgoingCallImpl } from './call/outgoing-call';
import { IncomingCallImpl } from './call/incoming-call';
import type { OutgoingCall, IncomingCall } from './call/call';

export interface WebRTCKitConfig {
  signaling: {
    host?: string;
    port?: number;
    path?: string;
    secure?: boolean;
  };
}

export class WebRTCKit {
  private constructor(
    private readonly peerId: PeerId,
    private readonly store: Store,
    public readonly media: MediaController
  ) {}

  static async create(config: WebRTCKitConfig): Promise<Result<WebRTCKit, Error>> {
    try {
      const peerId = createPeerId(`peer-${Date.now()}-${Math.random()}`);
      const initialState = createInitialKitState(peerId);
      const store = new Store(initialState);
      const media = new MediaController(store);

      const kit = new WebRTCKit(peerId, store, media);

      return success(kit);
    } catch (error) {
      return failure(error instanceof Error ? error : new Error(String(error)));
    }
  }

  get id(): PeerId {
    return this.peerId;
  }

  getState(): KitState {
    return this.store.getState();
  }

  subscribe(listener: StateListener): () => void {
    return this.store.subscribe(listener);
  }

  onAction(listener: ActionListener): () => void {
    return this.store.onAction(listener);
  }

  on(event: 'incoming-call', listener: (call: IncomingCall) => void): () => void {
    return this.store.onAction((action) => {
      if (action.type === 'call/received') {
        const call = new IncomingCallImpl(action.callId, this.store);
        listener(call);
      }
    });
  }

  async call(remotePeerId: PeerId): Promise<OutgoingCall> {
    const callId = createCallId(`call-${Date.now()}-${Math.random()}`);
    const call = new OutgoingCallImpl(callId, this.store);

    return call;
  }

  destroy(): void {
    this.store.destroy();
  }
}
