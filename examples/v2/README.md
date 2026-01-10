# V2 Examples

## Core Concepts

### 1. Type-Safe State Transitions

```typescript
// Compiler enforces valid operations per state
const outgoing: OutgoingCall = await kit.call(peerId);

outgoing.waitForAnswer(); // ✓ Valid
outgoing.cancel();        // ✓ Valid
outgoing.accept();        // ✗ Compile error - not an incoming call
outgoing.hangup();        // ✗ Compile error - not connected

const connected: ConnectedCall = await outgoing.waitForAnswer();
connected.hangup();       // ✓ Valid
connected.enableChat();   // ✓ Valid
```

### 2. Illegal States Are Unrepresentable

**Problem (V1):** Could have inconsistent state
```typescript
// V1: These contradictions were possible
call.state = 'ended'
call.remoteStream = <active stream> // inconsistent!
```

**Solution (V2):** Discriminated unions make this impossible
```typescript
type CallState =
  | { type: 'idle' }  // No remoteStream field exists
  | { type: 'connected', remoteStream: MediaStream }  // Has stream
  | { type: 'ended' }  // No remoteStream field exists

// Can't have ended + remoteStream - TypeScript prevents it
```

### 3. Single Source of Truth

```typescript
kit.subscribe((update) => {
  // Every state change comes through here
  console.log('Action:', update.action.type);
  console.log('Before:', update.previous);
  console.log('After:', update.current);

  // Perfect for Redux DevTools, logging, analytics
});
```

### 4. Framework Integration

#### React

```typescript
function useWebRTCKit(config) {
  const [state, setState] = useState(null);
  const kitRef = useRef();

  useEffect(() => {
    WebRTCKit.create(config).then(result => {
      if (result.ok) {
        kitRef.current = result.value;
        setState(result.value.getState());
        result.value.subscribe(u => setState(u.current));
      }
    });

    return () => kitRef.current?.destroy();
  }, []);

  return { state, kit: kitRef.current };
}
```

#### Vue

```typescript
import { reactive, onMounted, onUnmounted } from 'vue';

export function useWebRTCKit(config) {
  const state = reactive({ value: null });
  let kit;

  onMounted(async () => {
    const result = await WebRTCKit.create(config);
    if (result.ok) {
      kit = result.value;
      state.value = kit.getState();
      kit.subscribe(u => state.value = u.current);
    }
  });

  onUnmounted(() => kit?.destroy());

  return { state, kit };
}
```

#### Svelte

```typescript
import { writable } from 'svelte/store';

export function createWebRTCStore(config) {
  const { subscribe, set } = writable(null);
  let kit;

  WebRTCKit.create(config).then(result => {
    if (result.ok) {
      kit = result.value;
      set(kit.getState());
      kit.subscribe(u => set(u.current));
    }
  });

  return {
    subscribe,
    call: (peerId) => kit.call(peerId),
    destroy: () => kit.destroy()
  };
}

// In component:
const callKit = createWebRTCStore(config);
$: callState = $callKit?.call;
```

## Advanced Patterns

### Action Logging

```typescript
kit.onAction((action) => {
  console.log(`[${action.timestamp_ms}] ${action.type}`, action);

  // Send to analytics
  analytics.track(action.type, {
    traceId: action.traceId,
    timestamp: action.timestamp_ms,
  });
});
```

### Time-Travel Debugging

```typescript
const actions: Action[] = [];

kit.onAction((action) => {
  actions.push(action);
});

// Replay actions to reconstruct any state
function replayToTime(timestamp: number) {
  let state = createInitialKitState(peerId);

  for (const action of actions) {
    if (action.timestamp_ms > timestamp) break;
    state = rootReducer(state, action);
  }

  return state;
}
```

### Selective Subscriptions

```typescript
// Subscribe only to call state changes
kit.subscribe((update) => {
  if (update.previous.call.type !== update.current.call.type) {
    console.log('Call state changed:', update.current.call.type);
  }
});

// Subscribe only to specific actions
kit.onAction((action) => {
  if (action.type.startsWith('call/')) {
    console.log('Call action:', action);
  }
});
```

### Middleware Pattern

```typescript
function createLoggingMiddleware() {
  return (action: Action, next: (action: Action) => void) => {
    console.log('Before:', action);
    next(action);
    console.log('After:', store.getState());
  };
}

// Apply middleware (custom store wrapper needed)
```

## Benefits

1. **No Defensive Programming**: Types prevent invalid operations
2. **Easy Testing**: Pure reducers, predictable state
3. **Framework Agnostic**: Works with React, Vue, Svelte, Angular
4. **Debuggable**: Action log = complete history
5. **Type Safe**: Compile-time guarantees, no runtime surprises
