/**
 * Central state store with subscription system
 * Single source of truth for all kit state
 */

import type { KitState } from '../types/kit-state';
import type { Action } from '../types/action';

export type StateListener = (update: StateUpdate) => void;
export type ActionListener = (action: Action) => void;

export interface StateUpdate {
  readonly previous: KitState;
  readonly current: KitState;
  readonly action: Action;
  readonly timestamp_ms: number;
}

export class Store {
  private state: KitState;
  private stateListeners = new Set<StateListener>();
  private actionListeners = new Set<ActionListener>();

  constructor(initialState: KitState) {
    this.state = initialState;
  }

  getState(): KitState {
    return this.state;
  }

  dispatch(action: Action, reducer: (state: KitState, action: Action) => KitState): void {
    const previous = this.state;
    const current = reducer(previous, action);

    this.state = current;

    const update: StateUpdate = {
      previous,
      current,
      action,
      timestamp_ms: Date.now(),
    };

    this.notifyActionListeners(action);
    this.notifyStateListeners(update);
  }

  subscribe(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    return () => this.stateListeners.delete(listener);
  }

  onAction(listener: ActionListener): () => void {
    this.actionListeners.add(listener);
    return () => this.actionListeners.delete(listener);
  }

  private notifyStateListeners(update: StateUpdate): void {
    this.stateListeners.forEach((listener) => {
      try {
        listener(update);
      } catch (error) {
        console.error('Error in state listener:', error);
      }
    });
  }

  private notifyActionListeners(action: Action): void {
    this.actionListeners.forEach((listener) => {
      try {
        listener(action);
      } catch (error) {
        console.error('Error in action listener:', error);
      }
    });
  }

  destroy(): void {
    this.stateListeners.clear();
    this.actionListeners.clear();
  }
}
