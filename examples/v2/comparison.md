# Side-by-Side Comparison: V1 vs V2

## Simple Call Flow

### V1 (Old Way)
```typescript
import { CallClient } from 'webrtc-call-kit';
import { MediaController } from 'webrtc-call-kit';

// Setup
const client = await CallClient.create({ signaling: { host: 'localhost' } });
const mediaController = new MediaController();

// Acquire media
const localMedia = await mediaController.acquire({ audio: true, video: true });

// Make call
const call = await client.call('peer-123', localMedia);

// Listen to state changes
call.on('state-changed', (state) => {
  if (state.type === 'connected') {
    console.log('Connected!', state.remoteStream);
  }
});

// Toggle audio (need to track state manually)
call.muteAudio();

// Problems:
// 1. Can call methods in wrong state → runtime errors
// 2. State scattered across call and mediaController
// 3. Multiple event listeners needed
// 4. No type safety for state transitions
```

### V2 (New Way)
```typescript
import { WebRTCKit, createPeerId } from 'webrtc-call-kit/v2';

// Setup
const kit = (await WebRTCKit.create({ signaling: { host: 'localhost' } })).value;

// Acquire media
const mediaResult = await kit.media.acquire({ audio: true, video: true });
if (!mediaResult.ok) {
  console.error('Failed to acquire media:', mediaResult.error);
  return;
}

// Make call
const outgoing = await kit.call(createPeerId('peer-123'));
const connected = await outgoing.waitForAnswer({ timeout_ms: 30000 });

console.log('Connected!', connected.getRemoteStream());

// Toggle audio (state managed by kit)
await kit.media.setAudioEnabled(false);

// Benefits:
// 1. Can't call wrong methods → COMPILE errors
// 2. All state in one place
// 3. Single subscription for everything
// 4. Full type safety
```

## React Integration

### V1 (Manual State Sync)
```typescript
function CallComponent() {
  const [callState, setCallState] = useState(null);
  const [mediaState, setMediaState] = useState(null);
  const [chatState, setChatState] = useState(null);
  const clientRef = useRef(null);
  const callRef = useRef(null);
  const mediaRef = useRef(null);

  useEffect(() => {
    CallClient.create(config).then(client => {
      clientRef.current = client;

      client.on('incoming-call', (call) => {
        callRef.current = call;

        call.on('state-changed', setCallState);
        call.on('remote-track-added', handleTrack);
        // More listeners...
      });
    });

    return () => {
      // Manual cleanup
      callRef.current?.removeAllListeners();
      clientRef.current?.destroy();
    };
  }, []);

  useEffect(() => {
    const media = new MediaController();
    mediaRef.current = media;

    media.on('device-changed', setMediaState);
    // More listeners...

    return () => {
      media.removeAllListeners();
    };
  }, []);

  const handleMute = () => {
    if (callRef.current) {
      callRef.current.muteAudio();
    }
  };

  // Problems:
  // 1. Multiple refs and state variables
  // 2. Manual event listener management
  // 3. Easy to forget cleanup
  // 4. No single source of truth
}
```

### V2 (Single Subscription)
```typescript
function CallComponent() {
  const { state, kit } = useWebRTCKit(config);

  if (!state) return <div>Loading...</div>;

  return (
    <div>
      {state.call.type === 'connected' && (
        <button onClick={() => kit.media.setAudioEnabled(false)}>
          Mute
        </button>
      )}
    </div>
  );
}

// Custom hook (reusable across all components):
function useWebRTCKit(config) {
  const [state, setState] = useState(null);
  const kitRef = useRef();

  useEffect(() => {
    WebRTCKit.create(config).then(result => {
      if (result.ok) {
        kitRef.current = result.value;
        setState(result.value.getState());

        // Single subscription for ALL state
        result.value.subscribe(update => {
          setState(update.current);
        });
      }
    });

    return () => kitRef.current?.destroy();
  }, []);

  return { state, kit: kitRef.current };
}

// Benefits:
// 1. One state variable
// 2. One subscription
// 3. Automatic cleanup
// 4. Single source of truth
```

## Type Safety Comparison

### V1 (Runtime Checks)
```typescript
const call = await client.call(peerId, media);

// Can call these anytime - might throw
call.hangup();     // Throws if not connected
call.accept(media); // Throws - this is outgoing call
call.reject('busy'); // Throws - this is outgoing call

// No compile-time protection
```

### V2 (Compile-Time Safety)
```typescript
const outgoing: OutgoingCall = await kit.call(peerId);

// These won't compile:
outgoing.hangup();      // ✗ Compile error
outgoing.accept(media); // ✗ Compile error

// These will compile:
outgoing.waitForAnswer(); // ✓ OK
outgoing.cancel();        // ✓ OK

const connected: ConnectedCall = await outgoing.waitForAnswer();

// Now these work:
connected.hangup();       // ✓ OK
connected.enableChat();   // ✓ OK
connected.getRemoteStream(); // ✓ OK

// These still don't:
connected.accept(media);  // ✗ Compile error
connected.cancel();       // ✗ Compile error
```

## Error Handling

### V1 (try/catch)
```typescript
try {
  const media = await mediaController.acquire({ audio: true });
  // Easy to forget error handling
  const call = await client.call(peerId, media);
} catch (error) {
  // Catch-all - don't know which operation failed
  console.error(error);
}
```

### V2 (Result Types)
```typescript
const mediaResult = await kit.media.acquire({ audio: true });

// Forced to handle result
if (!mediaResult.ok) {
  // Know exactly what failed
  console.error('Media acquisition failed:', mediaResult.error);
  return;
}

const stream = mediaResult.value; // Safe to use

const kitResult = await WebRTCKit.create(config);
if (!kitResult.ok) {
  console.error('Kit creation failed:', kitResult.error);
  return;
}

const kit = kitResult.value; // Safe to use
```

## State Management

### V1 (Scattered State)
```typescript
// State lives in multiple places
const callState = call.getState();           // Call state
const mediaState = mediaController.getLocalMedia(); // Media state
const chatState = chat.getState();           // Chat state
const devices = await mediaController.getDevices(); // Device list

// Need to manually keep them in sync
call.on('state-changed', handler1);
mediaController.on('device-changed', handler2);
chat.on('message-received', handler3);
```

### V2 (Centralized State)
```typescript
// All state in one object
const state = kit.getState();

console.log(state.call);    // CallState
console.log(state.media);   // MediaState
console.log(state.chat);    // ChatState
console.log(state.devices); // DeviceInfo[]

// One subscription for everything
kit.subscribe((update) => {
  console.log('Previous:', update.previous);
  console.log('Current:', update.current);
  console.log('Action:', update.action);

  // Framework integration is just:
  setState(update.current);
});
```

## Advanced: Action Logging

### V1 (Not Possible)
```typescript
// No built-in action/event logging system
// Would need to wrap every method manually
```

### V2 (Built-in)
```typescript
// Every state change has an action
kit.onAction((action) => {
  console.log(`[${action.timestamp_ms}] ${action.type}`);

  // Send to analytics
  analytics.track(action.type, {
    traceId: action.traceId,
    timestamp: action.timestamp_ms,
  });
});

// Complete action log = time-travel debugging
const actions: Action[] = [];
kit.onAction(action => actions.push(action));

// Replay to any point in time
function replayToTimestamp(timestamp: number) {
  let state = createInitialKitState(peerId);
  for (const action of actions) {
    if (action.timestamp_ms > timestamp) break;
    state = rootReducer(state, action);
  }
  return state;
}
```

## Summary

| Aspect | V1 | V2 |
|--------|----|----|
| **Entry points** | 3 (CallClient, MediaController, ChatController) | 1 (WebRTCKit) |
| **Type safety** | Partial (runtime checks) | Complete (compile-time) |
| **State location** | Scattered | Centralized |
| **Error handling** | try/catch | Result types |
| **React integration** | Manual sync | One hook |
| **Event listeners** | Multiple per component | One per app |
| **Illegal operations** | Runtime errors | Compile errors |
| **Debugging** | Console logs | Action log + time-travel |
| **Lines of code** | More boilerplate | Less boilerplate |

**Bottom Line:**
- V1: Flexible but error-prone, requires manual state management
- V2: Type-safe and simple, automatic state management
