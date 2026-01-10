# WebRTC Call Kit

Developer-friendly WebRTC abstraction for 1:1 video/audio calls with **type-safe state management** and **framework-agnostic integration**.

## Features

✅ **Type-Safe State Transitions** - Illegal operations are compile errors, not runtime errors
✅ **Single Source of Truth** - Centralized state store with event sourcing
✅ **Framework Agnostic** - Works seamlessly with React, Vue, Svelte, Angular
✅ **Zero Boilerplate** - One subscription for all state changes
✅ **Explicit Error Handling** - Result types instead of thrown exceptions
✅ **Production Ready** - Fully typed, testable, debuggable

## Quick Start

### Installation

```bash
npm install webrtc-call-kit
```

### Basic Usage (V2)

```typescript
import { WebRTCKit, createPeerId } from 'webrtc-call-kit/v2';

// Create kit instance
const kit = (await WebRTCKit.create({
  signaling: { host: 'localhost', port: 9000 }
})).value;

// Subscribe to all state changes (perfect for React/Vue/Svelte)
kit.subscribe((update) => {
  console.log('State changed:', update.current);
  setState(update.current); // Framework integration
});

// Make a call
const outgoing = await kit.call(createPeerId('peer-123'));
const connected = await outgoing.waitForAnswer({ timeout_ms: 30000 });

// Control media
await kit.media.setAudioEnabled(false); // Mute
await kit.media.setVideoEnabled(true);  // Enable video

// End call
await connected.hangup();
```

### React Integration

```typescript
import { WebRTCKit } from 'webrtc-call-kit/v2';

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

// In your component:
function VideoCall() {
  const { state, kit } = useWebRTCKit(config);

  return (
    <div>
      {state?.call.type === 'connected' && (
        <button onClick={() => kit.media.setAudioEnabled(false)}>
          Mute
        </button>
      )}
    </div>
  );
}
```

## Why V2?

### Problem: Illegal States (V1)

```typescript
// V1: Can call methods in wrong state → runtime errors
const call = await client.call(peerId, media);
call.hangup(); // ❌ Throws if not connected
call.accept(); // ❌ Runtime error - this is an outgoing call
```

### Solution: Type-Safe States (V2)

```typescript
// V2: Illegal operations are COMPILE errors
const outgoing: OutgoingCall = await kit.call(peerId);

outgoing.hangup();  // ✗ COMPILE ERROR - method doesn't exist
outgoing.accept();  // ✗ COMPILE ERROR - method doesn't exist

const connected: ConnectedCall = await outgoing.waitForAnswer();
connected.hangup(); // ✓ OK - ConnectedCall has hangup method
```

### Problem: Scattered State (V1)

```typescript
// V1: State lives in multiple places
call.on('state-changed', handler1);
media.on('device-changed', handler2);
chat.on('message-received', handler3);

const callState = call.getState();
const mediaState = media.getState();
const chatState = chat.getState();
```

### Solution: Centralized Store (V2)

```typescript
// V2: All state in one place, one subscription
kit.subscribe((update) => {
  console.log('Previous:', update.previous);
  console.log('Current:', update.current);
  console.log('Action:', update.action);

  // Framework integration is just:
  setState(update.current);
});

const state = kit.getState();
console.log(state.call);    // CallState
console.log(state.media);   // MediaState
console.log(state.chat);    // ChatState
console.log(state.devices); // DeviceInfo[]
```

## Key Concepts

### 1. Branded Types Prevent Mistakes

```typescript
import { createPeerId } from 'webrtc-call-kit/v2';

function call(peer: PeerId) { ... }

call('random-string'); // ✗ COMPILE ERROR
call(callId);          // ✗ COMPILE ERROR - wrong type
call(createPeerId('peer-123')); // ✓ OK
```

### 2. Result Types for Explicit Errors

```typescript
const result = await kit.media.acquire({ audio: true });

if (result.ok) {
  const stream = result.value;
} else {
  const error = result.error;
}

// Can't access value without checking - compiler enforces it
```

### 3. State-Based Call Types

```typescript
type OutgoingCall = {
  waitForAnswer(): Promise<ConnectedCall>;
  cancel(): Promise<EndedCall>;
  // ❌ No accept() - not an incoming call
  // ❌ No hangup() - not connected yet
}

type ConnectedCall = {
  hangup(): Promise<EndedCall>;
  enableChat(): Promise<ConnectedCallWithChat>;
  getRemoteStream(): MediaStream;
  // ❌ No accept() - already connected
  // ❌ No cancel() - already connected
}
```

### 4. Single Subscription Pattern

```typescript
// Works with ANY framework
kit.subscribe((update) => {
  // React
  setState(update.current);

  // Vue
  state.value = update.current;

  // Svelte
  set(update.current);

  // Angular
  subject.next(update.current);
});
```

## Architecture

```
┌─────────────────────────────────┐
│      User Application           │
│   (React/Vue/Svelte/etc.)       │
└────────────┬────────────────────┘
             │
             │ Single API: WebRTCKit
             │
             ▼
┌──────────────────────────────────┐
│         WebRTCKit                │
│  ┌────────────────────────────┐  │
│  │   Centralized Store        │  │
│  │   - call: CallState        │  │
│  │   - media: MediaState      │  │
│  │   - chat: ChatState        │  │
│  │   - devices: DeviceInfo[]  │  │
│  └────────────────────────────┘  │
│                                  │
│  Action → Reducer → New State    │
│            ↓                     │
│      Notify Subscribers          │
└──────────────────────────────────┘
```

## API Overview

### WebRTCKit

```typescript
const kit = (await WebRTCKit.create(config)).value;

kit.id                  // Your peer ID
kit.call(peerId)        // Start call → OutgoingCall
kit.on('incoming-call') // Handle incoming calls
kit.subscribe(listener) // Subscribe to state changes
kit.media               // MediaController
kit.getState()          // Current state snapshot
kit.destroy()           // Cleanup
```

### Call Types

```typescript
OutgoingCall
  - waitForAnswer(options?)  → Promise<ConnectedCall>
  - cancel()                 → Promise<EndedCall>

IncomingCall
  - accept(media)            → Promise<ConnectedCall>
  - reject(reason)           → Promise<EndedCall>

ConnectedCall
  - hangup()                 → Promise<EndedCall>
  - enableChat()             → Promise<ConnectedCallWithChat>
  - getRemoteStream()        → MediaStream

EndedCall
  - getReason()              → EndReason
  - getDuration()            → number | undefined
```

### MediaController

```typescript
kit.media.acquire(constraints)      // Get camera/mic
kit.media.acquireScreen()           // Get screen share
kit.media.setAudioEnabled(bool)     // Toggle audio
kit.media.setVideoEnabled(bool)     // Toggle video
kit.media.useAudioDevice(id)        // Switch mic
kit.media.useVideoDevice(id)        // Switch camera
kit.media.getDevices()              // List devices
kit.media.getState()                // Media state
```

## Examples

### Complete Video Call App

See [examples/v2/complete-app.tsx](examples/v2/complete-app.tsx) for a production-ready example with:
- Incoming/outgoing call handling
- Video rendering
- Device selection
- Media controls
- Error handling

### Framework Integration

- **React**: [examples/v2/react-example.tsx](examples/v2/react-example.tsx)
- **Vue**: [examples/v2/README.md](examples/v2/README.md#vue)
- **Svelte**: [examples/v2/README.md](examples/v2/README.md#svelte)

## Documentation

- 📘 [API Reference](docs/API_V2.md) - Complete API documentation
- 🏗️ [Architecture](src/v2/README.md) - Technical architecture details
- 🔄 [Migration Guide](MIGRATION_V2.md) - Upgrading from V1 to V2
- 📊 [Comparison](examples/v2/comparison.md) - V1 vs V2 side-by-side

## Comparison: V1 vs V2

| Feature | V1 | V2 |
|---------|----|----|
| Entry points | 3 classes | 1 class |
| Type safety | Partial (runtime) | Complete (compile-time) |
| State location | Scattered | Centralized |
| Error handling | try/catch | Result types |
| Framework integration | Manual sync | Single subscription |
| Illegal operations | Runtime errors | Compile errors |
| Event sourcing | No | Yes |
| Time-travel debug | No | Yes |

## Benefits

✅ **No Defensive Programming** - Types prevent invalid operations
✅ **Easy Testing** - Pure reducers, predictable state
✅ **Framework Agnostic** - Works with any reactive framework
✅ **Debuggable** - Complete action log for time-travel debugging
✅ **Type Safe** - Compile-time guarantees eliminate runtime surprises
✅ **Simple API** - One entry point, one subscription

## Development

```bash
# Install dependencies
npm install

# Run TypeScript compiler in watch mode
npm run dev

# Run tests
npm test

# Type check
npm run typecheck

# Build
npm run build
```

## License

MIT

## Contributing

Contributions welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) first.

## Support

- 🐛 [Report Issues](https://github.com/suraj0901/call-kit/issues)
- 💬 [Discussions](https://github.com/suraj0901/call-kit/discussions)
- 📧 Email: support@callkit.dev

---

**Built with TypeScript** • **Type-safe by design** • **Framework agnostic**
