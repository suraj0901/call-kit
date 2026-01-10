# WebRTC Call Kit V2 - Architecture

## Design Philosophy

V2 is built on three core principles:

1. **Make Illegal States Unrepresentable** - Use TypeScript's type system to prevent invalid operations at compile time
2. **Single Source of Truth** - Centralized state store with event sourcing
3. **Framework Agnostic** - Easy integration with React, Vue, Svelte, Angular via simple subscription model

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                        WebRTCKit                            │
│  (Single entry point - orchestrates everything)             │
└─────────────────┬───────────────────────────────────────────┘
                  │
        ┌─────────┴─────────┐
        │                   │
        ▼                   ▼
┌───────────────┐   ┌──────────────┐
│     Store     │   │MediaController│
│ (State + Sub) │   │ (Device Mgmt)│
└───────┬───────┘   └──────────────┘
        │
        ├── Dispatches Actions
        ├── Runs Reducer
        ├── Notifies Subscribers
        │
        ▼
┌─────────────────────────────────────┐
│         KitState                    │
│  ├─ call: CallState                │
│  ├─ media: MediaState               │
│  ├─ chat: ChatState                 │
│  └─ devices: DeviceInfo[]           │
└─────────────────────────────────────┘
```

## Type System Design

### 1. Branded Types

Prevent mixing semantically different strings:

```typescript
type PeerId = string & { readonly __brand: 'PeerId' };
type CallId = string & { readonly __brand: 'CallId' };

// Can't mix these up - compile error
function call(peer: PeerId) { ... }
call(callId); // ✗ Type error
```

**Files:**
- [types/branded.ts](./types/branded.ts) - Brand definitions and factories

### 2. Phantom Types

Encode resource lifecycle in types:

```typescript
type Resource<T, S> = T & { readonly __phantom: S };
type Acquired = { readonly __state: 'acquired' };
type Released = { readonly __state: 'released' };

class MediaStream<S> {
  getTracks(this: MediaStream<Acquired>) { ... }  // Only acquired streams
  release(this: MediaStream<Acquired>): MediaStream<Released> { ... }
}
```

**Files:**
- [types/phantom.ts](./types/phantom.ts) - Phantom type utilities

### 3. Discriminated Unions

Make illegal states unrepresentable:

```typescript
type CallState =
  | { type: 'idle' }
  | { type: 'connected', remotePeerId: PeerId, remoteStream: MediaStream }
  | { type: 'ended', reason: EndReason }

// Can't have ended state with a stream - TypeScript prevents it
```

**Files:**
- [types/state.ts](./types/state.ts) - Call and media state definitions
- [types/chat-state.ts](./types/chat-state.ts) - Chat state
- [types/kit-state.ts](./types/kit-state.ts) - Global state

### 4. State as Generic Parameter

Call class with state-dependent methods:

```typescript
class Call<S extends CallStateType> {
  accept: S extends 'incoming' ? (media: MediaStream) => Promise<Call<'connected'>> : never
  hangup: S extends 'connected' ? () => Promise<Call<'ended'>> : never
}

const outgoing: Call<'outgoing'> = ...
outgoing.accept(); // ✗ Type error - not an incoming call
```

**Files:**
- [call/call.ts](./call/call.ts) - Base Call class
- [call/incoming-call.ts](./call/incoming-call.ts) - IncomingCall (accept/reject)
- [call/outgoing-call.ts](./call/outgoing-call.ts) - OutgoingCall (waitForAnswer/cancel)
- [call/connected-call.ts](./call/connected-call.ts) - ConnectedCall (hangup/enableChat)
- [call/ended-call.ts](./call/ended-call.ts) - EndedCall (read-only)

## State Management

### Action-Based Updates

All state changes go through actions:

```typescript
type Action =
  | { type: 'call/initiated', callId, remotePeerId, ... }
  | { type: 'call/connected', remoteStream, ... }
  | { type: 'media/audio-toggled', enabled, ... }
  | ...

// Every action has:
// - traceId (for distributed tracing)
// - timestamp_ms (for time-travel debugging)
// - type-specific payload
```

**Files:**
- [types/action.ts](./types/action.ts) - All action type definitions

### Reducer Pattern

Pure function that transitions state:

```typescript
function rootReducer(state: KitState, action: Action): KitState {
  switch (action.type) {
    case 'call/initiated':
      return { ...state, call: { type: 'outgoing', ... } };
    case 'call/connected':
      return { ...state, call: { type: 'connected', remoteStream, ... } };
    // ...
  }
}
```

**Benefits:**
- Testable (pure function)
- Debuggable (input → output)
- Time-travel capable (replay actions)

**Files:**
- [store/reducer.ts](./store/reducer.ts) - Root reducer implementation

### Store

Central state container with subscription system:

```typescript
class Store {
  dispatch(action, reducer)  // Apply action via reducer
  subscribe(listener)        // Listen to state changes
  onAction(listener)         // Listen to specific actions
  getState()                 // Get current state snapshot
}
```

**Files:**
- [store/store.ts](./store/store.ts) - Store implementation

## Error Handling

### Result Type

No thrown exceptions - explicit error handling:

```typescript
type Result<T, E> = Success<T> | Failure<E>;

const result = await kit.media.acquire({ audio: true });

if (result.ok) {
  const stream = result.value;
} else {
  const error = result.error;
}
```

**Benefits:**
- Can't forget error handling (compiler enforces checking)
- No hidden control flow (no try/catch)
- Type-safe error values

**Files:**
- [types/result.ts](./types/result.ts) - Result type utilities

## Framework Integration

### React

```typescript
function useWebRTCKit(config) {
  const [state, setState] = useState(null);

  useEffect(() => {
    WebRTCKit.create(config).then(result => {
      result.value.subscribe(u => setState(u.current));
    });
  }, []);

  return state;
}
```

### Vue

```typescript
export function useWebRTCKit(config) {
  const state = reactive({ value: null });

  onMounted(async () => {
    const kit = await WebRTCKit.create(config);
    kit.value.subscribe(u => state.value = u.current);
  });

  return state;
}
```

### Svelte

```typescript
const callKit = createWebRTCStore(config);
$: callState = $callKit?.call;
```

## File Structure

```
v2/
├── types/
│   ├── branded.ts        # Branded type definitions
│   ├── phantom.ts        # Phantom type utilities
│   ├── result.ts         # Result<T, E> type
│   ├── state.ts          # Call and media state
│   ├── chat-state.ts     # Chat state
│   ├── kit-state.ts      # Global state
│   └── action.ts         # All action types
├── store/
│   ├── store.ts          # Central state store
│   └── reducer.ts        # Root reducer
├── call/
│   ├── call.ts           # Base Call<S> class
│   ├── incoming-call.ts  # IncomingCall implementation
│   ├── outgoing-call.ts  # OutgoingCall implementation
│   ├── connected-call.ts # ConnectedCall implementation
│   └── ended-call.ts     # EndedCall implementation
├── media/
│   └── media-controller.ts  # Media device management
├── chat/
│   └── chat-controller.ts   # Chat functionality
└── webrtc-kit.ts         # Main entry point
```

## Key Differences from V1

| Aspect | V1 | V2 |
|--------|----|----|
| **State checking** | Runtime | Compile time |
| **State location** | Scattered | Centralized store |
| **Error handling** | try/catch | Result types |
| **Type safety** | Partial | Full (branded + phantom) |
| **Framework integration** | Manual sync | Single subscription |
| **Event sourcing** | No | Yes (action log) |
| **Time-travel debugging** | No | Yes |
| **Illegal states** | Possible at runtime | Impossible at compile time |

## Testing

V2 is designed for testability:

```typescript
// Test reducers (pure functions)
expect(rootReducer(idleState, initiateAction)).toEqual(outgoingState);

// Test type safety (compile-time tests)
const outgoing: OutgoingCall = ...;
outgoing.accept(); // ✗ Compile error caught in tests

// Test state transitions
const updates = [];
store.subscribe(u => updates.push(u));
// Assert on state transitions
```

**Files:**
- [\_\_tests\_\_/illegal-states.test.ts](./__tests__/illegal-states.test.ts) - Type safety tests
- [\_\_tests\_\_/store.test.ts](./__tests__/store.test.ts) - State management tests

## Next Steps

1. Integrate with existing PeerJS signaling layer
2. Add ICE candidate and connection stats events
3. Implement bandwidth monitoring
4. Add reconnection logic
5. Performance optimizations (memoization, virtual lists)

## Resources

- [Migration Guide](../../MIGRATION_V2.md) - V1 → V2 migration
- [Examples](../../examples/v2/) - Framework integration examples
- [API Documentation](../../API.md) - Full API reference
