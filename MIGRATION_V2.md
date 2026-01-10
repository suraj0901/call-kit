# Migration Guide: V1 → V2

## Overview

Version 2 introduces a **type-safe, event-driven architecture** that makes illegal states unrepresentable and simplifies framework integration.

## Key Changes

### 1. Single Entry Point

**V1:**
```typescript
import { CallClient } from 'webrtc-call-kit';

const client = await CallClient.create(config);
const mediaController = new MediaController();
```

**V2:**
```typescript
import { WebRTCKit } from 'webrtc-call-kit/v2';

const result = await WebRTCKit.create(config);
if (!result.ok) throw result.error;

const kit = result.value;
kit.media  // Media controller
kit.call() // Make calls
kit.subscribe() // Subscribe to all state changes
```

### 2. Type-Safe Call States

**V1:**
```typescript
const call = await client.call(peerId, media);

// Can call methods in wrong state - runtime errors
call.hangup(); // Might throw if not connected
call.accept(media); // Runtime error
```

**V2:**
```typescript
const outgoing: OutgoingCall = await kit.call(peerId);

outgoing.accept(media); // COMPILE ERROR - OutgoingCall has no accept
outgoing.hangup();      // COMPILE ERROR - OutgoingCall has no hangup

const connected: ConnectedCall = await outgoing.waitForAnswer();
connected.hangup();     // ✓ OK - ConnectedCall has hangup
```

### 3. Unified State Management

**V1:**
```typescript
// Multiple event listeners on different objects
call.on('state-changed', handler);
mediaController.on('device-changed', handler);
chat.on('message-received', handler);

// State scattered across objects
const callState = call.getState();
const mediaState = mediaController.getLocalMedia();
const chatState = chat.getState();
```

**V2:**
```typescript
// Single subscription for all state
kit.subscribe((update) => {
  console.log('State changed:', update.action.type);
  console.log('Previous:', update.previous);
  console.log('Current:', update.current);

  // Perfect for React/Vue/Svelte
  setState(update.current);
});

// Single state object
const state = kit.getState();
state.call    // CallState
state.media   // MediaState
state.chat    // ChatState
state.devices // DeviceInfo[]
```

### 4. Explicit Error Handling

**V1:**
```typescript
try {
  const media = await mediaController.acquire(constraints);
} catch (error) {
  // Error handling
}
```

**V2:**
```typescript
const result = await kit.media.acquire(constraints);

if (result.ok) {
  const stream = result.value;
} else {
  const error = result.error;
}

// No silent failures - must check result
```

### 5. Branded Types Prevent Mistakes

**V1:**
```typescript
function call(peerId: string) { ... }

call('random-string'); // ✓ Compiles but semantically wrong
call(callId);          // ✓ Compiles but wrong
```

**V2:**
```typescript
import { createPeerId } from 'webrtc-call-kit/v2';

function call(peerId: PeerId) { ... }

call('random-string'); // COMPILE ERROR
call(callId);          // COMPILE ERROR - CallId ≠ PeerId
call(createPeerId('peer-123')); // ✓ OK
```

## Complete Migration Examples

### Making a Call

**V1:**
```typescript
const client = await CallClient.create(config);
const media = new MediaController();

const localMedia = await media.acquire({ audio: true, video: true });
const call = await client.call(remotePeerId, localMedia);

call.on('state-changed', (state) => {
  if (state.type === 'connected') {
    console.log('Connected!');
  }
});
```

**V2:**
```typescript
const kit = (await WebRTCKit.create(config)).value;

const media = await kit.media.acquire({ audio: true, video: true });

if (!media.ok) {
  console.error('Failed to acquire media:', media.error);
  return;
}

const outgoing = await kit.call(createPeerId(remotePeerId));
const connected = await outgoing.waitForAnswer({ timeout_ms: 30000 });

console.log('Connected!');
const remoteStream = connected.getRemoteStream();
```

### Receiving a Call

**V1:**
```typescript
client.on('incoming-call', async (call) => {
  const media = await mediaController.acquire({ audio: true, video: true });
  await call.accept(media);
});
```

**V2:**
```typescript
kit.on('incoming-call', async (incoming: IncomingCall) => {
  const media = await kit.media.acquire({ audio: true, video: true });

  if (!media.ok) {
    await incoming.reject('media-unavailable');
    return;
  }

  const connected = await incoming.accept(media.value);
  // connected is type ConnectedCall - compiler knows available methods
});
```

### React Integration

**V1:**
```typescript
function useCall() {
  const [callState, setCallState] = useState(null);
  const [mediaState, setMediaState] = useState(null);
  const callRef = useRef(null);

  useEffect(() => {
    if (callRef.current) {
      callRef.current.on('state-changed', setCallState);
      callRef.current.on('remote-track-added', ...);
    }
  }, [callRef.current]);

  // Manual state synchronization
}
```

**V2:**
```typescript
function useWebRTCKit(config) {
  const [state, setState] = useState(null);
  const kitRef = useRef();

  useEffect(() => {
    WebRTCKit.create(config).then(result => {
      if (!result.ok) return;

      kitRef.current = result.value;
      setState(result.value.getState());

      // Single subscription
      result.value.subscribe((update) => {
        setState(update.current);
      });
    });

    return () => kitRef.current?.destroy();
  }, []);

  return { state, kit: kitRef.current };
}

// In component:
const { state, kit } = useWebRTCKit(config);

{state?.call.type === 'connected' && (
  <button onClick={() => kit.media.setAudioEnabled(false)}>
    Mute
  </button>
)}
```

## Breaking Changes

1. **Import paths changed**: `webrtc-call-kit` → `webrtc-call-kit/v2`
2. **CallClient renamed**: `CallClient` → `WebRTCKit`
3. **Result types**: All async operations return `Result<T, E>` instead of throwing
4. **Branded types**: String IDs must be created with factory functions
5. **State-based Call types**: `Call` → `OutgoingCall | IncomingCall | ConnectedCall | EndedCall`
6. **Single subscription**: Replace multiple event listeners with `kit.subscribe()`

## Benefits Summary

| Feature | V1 | V2 |
|---------|----|----|
| Illegal states | Runtime errors | Compile errors |
| State management | Scattered | Centralized store |
| Framework integration | Manual sync | Single subscription |
| Error handling | try/catch | Result types |
| Type safety | Partial | Full (branded + phantom) |
| Event sourcing | No | Yes (action log) |
| Time-travel debugging | No | Yes (via actions) |

## Gradual Migration

You can run V1 and V2 side-by-side:

```typescript
// Old code
import { CallClient } from 'webrtc-call-kit';

// New code
import { WebRTCKit } from 'webrtc-call-kit/v2';

// Migrate incrementally
```

## Next Steps

1. Update imports to `/v2`
2. Replace `CallClient.create()` with `WebRTCKit.create()`
3. Add Result type checking
4. Replace event listeners with `subscribe()`
5. Update Call type annotations
6. Use branded type factories

See `examples/v2/` for complete working examples.
