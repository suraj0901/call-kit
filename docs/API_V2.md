# WebRTC Call Kit V2 - API Reference

## Table of Contents

- [Installation](#installation)
- [Quick Start](#quick-start)
- [Core API](#core-api)
- [Type Definitions](#type-definitions)
- [Advanced Usage](#advanced-usage)

## Installation

```bash
npm install webrtc-call-kit
```

## Quick Start

```typescript
import { WebRTCKit, createPeerId } from 'webrtc-call-kit/v2';

// Create kit instance
const result = await WebRTCKit.create({
  signaling: { host: 'localhost', port: 9000 }
});

if (!result.ok) {
  console.error('Failed to create kit:', result.error);
  return;
}

const kit = result.value;

// Subscribe to all state changes
kit.subscribe((update) => {
  console.log('State changed:', update.current);
});

// Make a call
const outgoing = await kit.call(createPeerId('remote-peer-id'));
const connected = await outgoing.waitForAnswer({ timeout_ms: 30000 });

// Control media
await kit.media.setAudioEnabled(false);
await kit.media.setVideoEnabled(true);

// Hangup
await connected.hangup();
```

## Core API

### WebRTCKit

Main entry point for all operations.

#### Static Methods

##### `WebRTCKit.create(config: WebRTCKitConfig): Promise<Result<WebRTCKit, Error>>`

Creates a new WebRTCKit instance.

**Parameters:**
- `config.signaling.host` (string, optional): Signaling server host
- `config.signaling.port` (number, optional): Signaling server port
- `config.signaling.path` (string, optional): Signaling server path
- `config.signaling.secure` (boolean, optional): Use secure connection

**Returns:** `Promise<Result<WebRTCKit, Error>>`

**Example:**
```typescript
const result = await WebRTCKit.create({
  signaling: {
    host: 'signal.example.com',
    port: 443,
    secure: true
  }
});

if (result.ok) {
  const kit = result.value;
  // Use kit
} else {
  console.error('Error:', result.error);
}
```

#### Instance Properties

##### `kit.id: PeerId`

The unique identifier for this peer. Share this with others to receive calls.

**Example:**
```typescript
console.log('My ID:', kit.id);
// Send kit.id to other peers so they can call you
```

##### `kit.media: MediaController`

Access to media device management.

**Example:**
```typescript
const devices = kit.media.getDevices();
await kit.media.setAudioEnabled(false);
```

#### Instance Methods

##### `kit.call(remotePeerId: PeerId): Promise<OutgoingCall>`

Initiates a call to a remote peer.

**Parameters:**
- `remotePeerId`: The peer ID to call

**Returns:** `Promise<OutgoingCall>`

**Example:**
```typescript
const outgoing = await kit.call(createPeerId('peer-123'));
const connected = await outgoing.waitForAnswer();
```

##### `kit.getState(): KitState`

Returns the current state snapshot.

**Returns:** `KitState`

**Example:**
```typescript
const state = kit.getState();
console.log('Call state:', state.call.type);
console.log('Audio enabled:', state.media.audio.enabled);
```

##### `kit.subscribe(listener: StateListener): () => void`

Subscribes to all state changes.

**Parameters:**
- `listener`: Function called on every state change

**Returns:** Unsubscribe function

**Example:**
```typescript
const unsubscribe = kit.subscribe((update) => {
  console.log('Action:', update.action.type);
  console.log('Previous:', update.previous);
  console.log('Current:', update.current);
});

// Later: cleanup
unsubscribe();
```

##### `kit.onAction(listener: ActionListener): () => void`

Subscribes to specific actions.

**Parameters:**
- `listener`: Function called for each action

**Returns:** Unsubscribe function

**Example:**
```typescript
kit.onAction((action) => {
  if (action.type === 'call/ended') {
    console.log('Call ended:', action.reason);
  }
});
```

##### `kit.on(event: 'incoming-call', listener: (call: IncomingCall) => void): () => void`

Subscribes to incoming calls.

**Parameters:**
- `event`: Event name ('incoming-call')
- `listener`: Function called when call received

**Returns:** Unsubscribe function

**Example:**
```typescript
kit.on('incoming-call', async (incoming) => {
  const shouldAccept = confirm('Accept call?');

  if (shouldAccept) {
    const media = await kit.media.acquire({ audio: true, video: true });
    if (media.ok) {
      const connected = await incoming.accept(media.value);
    }
  } else {
    await incoming.reject('user-declined');
  }
});
```

##### `kit.destroy(): void`

Cleans up all resources.

**Example:**
```typescript
kit.destroy();
```

---

### OutgoingCall

Represents an outgoing call. Has methods to wait for answer or cancel.

#### Methods

##### `waitForAnswer(options?: { timeout_ms?: number }): Promise<ConnectedCall>`

Waits for the remote peer to answer.

**Parameters:**
- `options.timeout_ms` (optional): Timeout in milliseconds (default: 30000)

**Returns:** `Promise<ConnectedCall>`

**Throws:** Error if timeout or call rejected

**Example:**
```typescript
const outgoing = await kit.call(remotePeerId);

try {
  const connected = await outgoing.waitForAnswer({ timeout_ms: 45000 });
  console.log('Call connected!');
} catch (error) {
  console.error('Call failed:', error);
}
```

##### `cancel(): Promise<EndedCall>`

Cancels the outgoing call.

**Returns:** `Promise<EndedCall>`

**Example:**
```typescript
const outgoing = await kit.call(remotePeerId);

// User changed their mind
await outgoing.cancel();
```

---

### IncomingCall

Represents an incoming call. Has methods to accept or reject.

#### Methods

##### `accept(localStream: MediaStream): Promise<ConnectedCall>`

Accepts the incoming call with local media.

**Parameters:**
- `localStream`: Your local media stream

**Returns:** `Promise<ConnectedCall>`

**Example:**
```typescript
kit.on('incoming-call', async (incoming) => {
  const media = await kit.media.acquire({ audio: true, video: true });

  if (media.ok) {
    const connected = await incoming.accept(media.value);
    console.log('Call accepted and connected');
  }
});
```

##### `reject(reason: string): Promise<EndedCall>`

Rejects the incoming call.

**Parameters:**
- `reason`: Reason for rejection

**Returns:** `Promise<EndedCall>`

**Example:**
```typescript
kit.on('incoming-call', async (incoming) => {
  await incoming.reject('busy');
});
```

##### `getRemotePeerId(): PeerId`

Gets the peer ID of the caller.

**Returns:** `PeerId`

**Example:**
```typescript
kit.on('incoming-call', (incoming) => {
  console.log('Call from:', incoming.getRemotePeerId());
});
```

---

### ConnectedCall

Represents an active call. Has methods to hangup, enable chat, etc.

#### Methods

##### `hangup(): Promise<EndedCall>`

Ends the call.

**Returns:** `Promise<EndedCall>`

**Example:**
```typescript
const connected: ConnectedCall = await outgoing.waitForAnswer();

// Later...
const ended = await connected.hangup();
console.log('Call ended:', ended.getReason());
```

##### `enableChat(): Promise<ConnectedCallWithChat>`

Enables in-call chat.

**Returns:** `Promise<ConnectedCallWithChat>`

**Example:**
```typescript
const chatCall = await connected.enableChat();
const chat = chatCall.getChat();

await chat.send('Hello!');
```

##### `getRemoteStream(): MediaStream`

Gets the remote peer's media stream.

**Returns:** `MediaStream`

**Example:**
```typescript
const connected: ConnectedCall = await outgoing.waitForAnswer();
const remoteStream = connected.getRemoteStream();

// Attach to video element
videoElement.srcObject = remoteStream;
```

---

### EndedCall

Represents a call that has ended. Read-only information.

#### Methods

##### `getReason(): EndReason`

Gets the reason the call ended.

**Returns:** `EndReason` ('completed' | 'rejected' | 'cancelled' | 'timeout' | 'error' | 'remote-hangup')

**Example:**
```typescript
const ended = await connected.hangup();
console.log('Reason:', ended.getReason()); // 'completed'
```

##### `getDuration(): number | undefined`

Gets the call duration in milliseconds.

**Returns:** `number | undefined`

**Example:**
```typescript
const ended = await connected.hangup();
const duration = ended.getDuration();
console.log(`Call lasted ${duration}ms`);
```

---

### MediaController

Manages media devices and streams.

#### Methods

##### `acquire(constraints: MediaStreamConstraints): Promise<Result<MediaStream, Error>>`

Acquires user media (camera/microphone).

**Parameters:**
- `constraints`: Standard MediaStreamConstraints

**Returns:** `Promise<Result<MediaStream, Error>>`

**Example:**
```typescript
const result = await kit.media.acquire({
  audio: true,
  video: { width: 1280, height: 720 }
});

if (result.ok) {
  const stream = result.value;
  videoElement.srcObject = stream;
} else {
  console.error('Failed to get media:', result.error);
}
```

##### `acquireScreen(): Promise<Result<MediaStream, Error>>`

Acquires screen sharing stream.

**Returns:** `Promise<Result<MediaStream, Error>>`

**Example:**
```typescript
const result = await kit.media.acquireScreen();

if (result.ok) {
  const screenStream = result.value;
  // Use screen stream
}
```

##### `setAudioEnabled(enabled: boolean): Promise<void>`

Enables or disables audio.

**Parameters:**
- `enabled`: true to enable, false to disable

**Example:**
```typescript
// Mute
await kit.media.setAudioEnabled(false);

// Unmute
await kit.media.setAudioEnabled(true);
```

##### `setVideoEnabled(enabled: boolean): Promise<void>`

Enables or disables video.

**Parameters:**
- `enabled`: true to enable, false to disable

**Example:**
```typescript
// Stop video
await kit.media.setVideoEnabled(false);

// Start video
await kit.media.setVideoEnabled(true);
```

##### `useAudioDevice(deviceId: string): Promise<void>`

Switches to a specific audio input device.

**Parameters:**
- `deviceId`: Device ID from getDevices()

**Example:**
```typescript
const devices = kit.media.getDevices();
const audioDevices = devices.filter(d => d.kind === 'audioinput');

await kit.media.useAudioDevice(String(audioDevices[0].deviceId));
```

##### `useVideoDevice(deviceId: string): Promise<void>`

Switches to a specific video input device.

**Parameters:**
- `deviceId`: Device ID from getDevices()

**Example:**
```typescript
const devices = kit.media.getDevices();
const videoDevices = devices.filter(d => d.kind === 'videoinput');

await kit.media.useVideoDevice(String(videoDevices[0].deviceId));
```

##### `getState(): MediaState`

Gets current media state.

**Returns:** `MediaState`

**Example:**
```typescript
const mediaState = kit.media.getState();
console.log('Audio enabled:', mediaState.audio.enabled);
console.log('Video enabled:', mediaState.video.enabled);
console.log('Screen sharing:', mediaState.screenSharing);
```

##### `getDevices(): readonly DeviceInfo[]`

Gets list of available media devices.

**Returns:** `readonly DeviceInfo[]`

**Example:**
```typescript
const devices = kit.media.getDevices();

devices.forEach(device => {
  console.log(`${device.kind}: ${device.label}`);
});
```

---

### ChatController

Manages in-call messaging.

#### Methods

##### `send(content: string): Promise<MessageId>`

Sends a chat message.

**Parameters:**
- `content`: Message text

**Returns:** `Promise<MessageId>`

**Example:**
```typescript
const chatCall = await connected.enableChat();
const chat = chatCall.getChat();

const messageId = await chat.send('Hello!');
```

##### `getMessages(): readonly ChatMessage[]`

Gets all messages.

**Returns:** `readonly ChatMessage[]`

**Example:**
```typescript
const messages = chat.getMessages();
messages.forEach(msg => {
  console.log(`${msg.senderId}: ${msg.content}`);
});
```

##### `markAsRead(): void`

Marks all messages as read.

**Example:**
```typescript
chat.markAsRead();
```

##### `startTyping(): void`

Indicates you're typing.

**Example:**
```typescript
inputElement.addEventListener('keypress', () => {
  chat.startTyping();
});
```

##### `stopTyping(): void`

Indicates you stopped typing.

**Example:**
```typescript
inputElement.addEventListener('blur', () => {
  chat.stopTyping();
});
```

---

## Type Definitions

### Branded Types

```typescript
type PeerId = string & { readonly __brand: 'PeerId' };
type CallId = string & { readonly __brand: 'CallId' };
type MessageId = string & { readonly __brand: 'MessageId' };
type DeviceId = string & { readonly __brand: 'DeviceId' };

// Factory functions
createPeerId(value: string): PeerId
createCallId(value: string): CallId
createMessageId(value: string): MessageId
createDeviceId(value: string): DeviceId
```

### Result Type

```typescript
type Result<T, E> = Success<T> | Failure<E>;

interface Success<T> {
  ok: true;
  value: T;
}

interface Failure<E> {
  ok: false;
  error: E;
}
```

### State Types

```typescript
type CallState =
  | { type: 'idle' }
  | { type: 'outgoing'; callId: CallId; remotePeerId: PeerId; startedAt: number }
  | { type: 'incoming'; callId: CallId; remotePeerId: PeerId; receivedAt: number }
  | { type: 'connecting'; callId: CallId; remotePeerId: PeerId; startedAt: number }
  | { type: 'connected'; callId: CallId; remotePeerId: PeerId; connectedAt: number; remoteStream: MediaStream; chatEnabled: boolean }
  | { type: 'ended'; callId: CallId; remotePeerId: PeerId; reason: EndReason; endedAt: number; duration_ms?: number };

interface KitState {
  peerId: PeerId;
  call: CallState;
  media: MediaState;
  chat: ChatState | null;
  devices: readonly DeviceInfo[];
}
```

### Action Types

```typescript
type Action = CallAction | MediaAction | ChatAction | DeviceAction;

// All actions have:
// - type: string (e.g., 'call/initiated')
// - traceId: TraceId (for distributed tracing)
// - timestamp_ms: number
```

---

## Advanced Usage

### Time-Travel Debugging

```typescript
const actions: Action[] = [];

kit.onAction(action => actions.push(action));

// Replay actions to reconstruct state at any point
function replayToTime(timestamp: number) {
  let state = createInitialKitState(kit.id);

  for (const action of actions) {
    if (action.timestamp_ms > timestamp) break;
    state = rootReducer(state, action);
  }

  return state;
}
```

### Action-Based Analytics

```typescript
kit.onAction(action => {
  // Send to analytics
  analytics.track(action.type, {
    traceId: action.traceId,
    timestamp: action.timestamp_ms,
  });

  // Log important events
  if (action.type.startsWith('call/')) {
    logger.info('Call event', action);
  }
});
```

### Custom State Selectors

```typescript
function useCallState() {
  const [callState, setCallState] = useState(null);

  useEffect(() => {
    const unsubscribe = kit.subscribe(update => {
      if (update.previous.call !== update.current.call) {
        setCallState(update.current.call);
      }
    });

    return unsubscribe;
  }, []);

  return callState;
}
```

### Error Recovery

```typescript
const result = await kit.media.acquire({ audio: true, video: true });

if (!result.ok) {
  // Try audio-only fallback
  const audioOnly = await kit.media.acquire({ audio: true });

  if (audioOnly.ok) {
    console.log('Video failed, using audio-only');
  } else {
    console.error('No media available');
  }
}
```

---

## See Also

- [Migration Guide](../MIGRATION_V2.md) - Migrating from V1
- [Architecture](../src/v2/README.md) - Technical architecture
- [Examples](../examples/v2/) - Framework integration examples
