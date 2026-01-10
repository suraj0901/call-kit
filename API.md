# CallKit API Documentation

Comprehensive API reference for the CallKit WebRTC abstraction library.

## Table of Contents

1. [Core Concepts](#core-concepts)
2. [CallClient](#callclient)
3. [Call](#call)
4. [MediaController](#mediacontroller)
5. [ChatController](#chatcontroller)
6. [Type Definitions](#type-definitions)
7. [Error Handling](#error-handling)
8. [Event System](#event-system)

---

## Core Concepts

### Result Type

CallKit uses a Result type for error handling instead of throwing exceptions:

```typescript
type Result<T, E> =
  | { ok: true; value: T }
  | { ok: false; error: E }
```

**Example:**

```typescript
import { createMediaController, isResultOk, isResultError } from 'webrtc-call-kit'

const mediaController = createMediaController(true)
const result = await mediaController.acquire({ audio: true, video: true })

if (isResultOk(result)) {
  console.log('Media acquired:', result.value)
} else {
  console.error('Failed to acquire media:', result.error)
}
```

### Type-Driven State Machine

Calls follow a strict state machine where illegal states are unrepresentable in TypeScript:

```
idle → outgoing → connecting → connected → ended
         ↓            ↓            ↓
       ended       ended        ended

idle → incoming → connecting → connected → ended
         ↓            ↓            ↓
       ended       ended        ended
```

---

## CallClient

The main entry point for managing peer connections and creating calls.

### Factory Method

#### `CallClient.create(config?: CallClientConfig): Promise<Result<CallClient, ClientError>>`

Creates a new CallClient instance asynchronously.

**Parameters:**
- `config` (optional): Configuration object
  - `peerId?: string` - Custom peer ID (auto-generated if omitted)
  - `debug?: boolean` - Enable debug logging (default: false)
  - `timeout?: number` - Call timeout in milliseconds (default: 30000)
  - `peerOptions?: Record<string, unknown>` - PeerJS configuration options

**Returns:** `Promise<Result<CallClient, ClientError>>`

**Example:**

```typescript
import { CallClient } from 'webrtc-call-kit'

// Create with auto-generated peer ID
const result = await CallClient.create({ debug: true })

if (result.ok) {
  const client = result.value
  console.log('My peer ID:', client.peerId)
} else {
  console.error('Failed to create client:', result.error)
}

// Create with custom peer ID
const customResult = await CallClient.create({
  peerId: 'user-123',
  debug: true,
  timeout: 45000
})
```

### Properties

#### `peerId: string` (readonly)

The unique identifier of this peer. Share this ID with others to receive calls.

**Example:**

```typescript
console.log('Share this ID:', client.peerId)
```

### Methods

#### `call(remotePeerId: string, localMedia: LocalMedia): Call`

Initiates an outgoing call to a remote peer.

**Parameters:**
- `remotePeerId: string` - The peer ID to call
- `localMedia: LocalMedia` - Local media stream from MediaController

**Returns:** `Call` - Call object to manage the call

**Example:**

```typescript
const mediaController = createMediaController(true)
const mediaResult = await mediaController.acquire({ audio: true, video: true })

if (mediaResult.ok) {
  const call = client.call('remote-peer-id', mediaResult.value)

  call.on('state-changed', (state) => {
    console.log('Call state:', state.type)
  })
}
```

#### `destroy(): void`

Cleans up the CallClient, hangs up all active calls, and closes peer connection.

**Example:**

```typescript
// Clean up when done
client.destroy()
```

### Events

CallClient extends `TypedEventEmitter<CallClientEvents>` with the following events:

#### `incoming-call`

Emitted when receiving an incoming call.

**Handler:** `(call: Call) => void`

**Example:**

```typescript
client.on('incoming-call', async (call) => {
  console.log('Incoming call from:', call.remotePeerId)

  // Get user media
  const mediaResult = await mediaController.acquire({ audio: true, video: true })

  if (mediaResult.ok) {
    // Accept the call
    call.accept(mediaResult.value)

    // Or reject it
    // call.reject()
  }
})
```

#### `error`

Emitted on signaling errors.

**Handler:** `(error: ClientError) => void`

**Example:**

```typescript
client.on('error', (error) => {
  if (error.type === 'signaling-error') {
    console.error('Signaling failed:', error.originalError)
  }
})
```

#### `signaling-state-changed`

Emitted when peer connection state changes.

**Handler:** `(state: SignalingState) => void`

**SignalingState:** `'connecting' | 'connected' | 'disconnected' | 'destroyed'`

**Example:**

```typescript
client.on('signaling-state-changed', (state) => {
  console.log('Signaling state:', state)

  if (state === 'disconnected') {
    // Handle reconnection logic
  }
})
```

---

## Call

Represents a single 1:1 call with state machine management.

### Properties

#### `remotePeerId: string` (readonly)

The peer ID of the remote participant.

**Example:**

```typescript
console.log('Calling:', call.remotePeerId)
```

### Methods - State Inspection

#### `getState(): CallState`

Returns the current state of the call.

**Returns:** `CallState` - Current call state (see [CallState](#callstate))

**Example:**

```typescript
const state = call.getState()

switch (state.type) {
  case 'idle':
    console.log('No active call')
    break
  case 'outgoing':
    console.log('Calling...', state.remotePeerId)
    break
  case 'connected':
    console.log('Connected to:', state.remotePeerId)
    console.log('Duration:', Date.now() - state.connectedAt)
    break
  case 'ended':
    console.log('Call ended:', state.reason)
    if (state.duration) {
      console.log('Call duration:', state.duration, 'ms')
    }
    break
}
```

### Methods - Call Management

#### `accept(localMedia: LocalMedia): void`

Accepts an incoming call with the provided local media.

**Parameters:**
- `localMedia: LocalMedia` - Local media stream from MediaController

**Valid States:** `incoming`

**Example:**

```typescript
client.on('incoming-call', async (call) => {
  const mediaResult = await mediaController.acquire({ audio: true, video: true })

  if (mediaResult.ok) {
    call.accept(mediaResult.value)
  }
})
```

#### `reject(): void`

Rejects an incoming call.

**Valid States:** `incoming`

**Example:**

```typescript
client.on('incoming-call', (call) => {
  // Show UI to user
  if (userClickedReject) {
    call.reject()
  }
})
```

#### `cancel(): void`

Cancels an outgoing call before it's answered.

**Valid States:** `outgoing`

**Example:**

```typescript
const call = client.call('remote-peer-id', localMedia)

// User clicks cancel button
cancelButton.onclick = () => {
  call.cancel()
}
```

#### `hangup(): void`

Terminates an active call.

**Valid States:** `connecting`, `connected`

**Example:**

```typescript
hangupButton.onclick = () => {
  call.hangup()
}
```

### Methods - Audio Control

#### `muteAudio(): void`

Disables the local audio track.

**Valid States:** `connected`

**Example:**

```typescript
muteButton.onclick = () => {
  call.muteAudio()
}
```

#### `unmuteAudio(): void`

Enables the local audio track.

**Valid States:** `connected`

**Example:**

```typescript
unmuteButton.onclick = () => {
  call.unmuteAudio()
}
```

### Methods - Video Control

#### `enableVideo(): void`

Enables the local video track.

**Valid States:** `connected`

**Example:**

```typescript
videoOnButton.onclick = () => {
  call.enableVideo()
}
```

#### `disableVideo(): void`

Disables the local video track.

**Valid States:** `connected`

**Example:**

```typescript
videoOffButton.onclick = () => {
  call.disableVideo()
}
```

### Methods - Screen Sharing

#### `startScreenShare(newMedia: LocalMedia): void`

Switches from camera to screen sharing.

**Parameters:**
- `newMedia: LocalMedia` - Screen share media from MediaController

**Valid States:** `connected`

**Example:**

```typescript
shareScreenButton.onclick = async () => {
  const screenResult = await mediaController.switchToScreen({
    video: true,
    audio: true  // Include system audio
  })

  if (screenResult.ok) {
    call.startScreenShare(screenResult.value)
  }
}
```

#### `stopScreenShare(cameraMedia: LocalMedia): void`

Switches from screen sharing back to camera.

**Parameters:**
- `cameraMedia: LocalMedia` - Camera media from MediaController

**Valid States:** `connected`

**Example:**

```typescript
stopSharingButton.onclick = async () => {
  const cameraResult = await mediaController.switchToCamera()

  if (cameraResult.ok) {
    call.stopScreenShare(cameraResult.value)
  }
}
```

### Methods - Chat Integration

#### `enableChat(): ChatController | null`

Enables chat functionality for this call.

**Returns:** `ChatController | null` - ChatController instance or null if already enabled

**Valid States:** Any state (but only useful when `connected`)

**Example:**

```typescript
call.on('state-changed', (state) => {
  if (state.type === 'connected') {
    const chat = call.enableChat()
    if (chat) {
      chat.sendMessage('Hello!')

      chat.on('message-received', (message) => {
        console.log('Message:', message.content)
      })
    }
  }
})
```

#### `getChatController(): ChatController | null`

Returns the existing chat controller if enabled.

**Returns:** `ChatController | null` - Existing ChatController or null

**Example:**

```typescript
const chat = call.getChatController()
if (chat) {
  const state = chat.getState()
  console.log('Unread messages:', state.unreadCount)
}
```

### Events

Call extends `TypedEventEmitter<CallEvents>` with the following events:

#### `state-changed`

Emitted whenever the call state changes.

**Handler:** `(state: CallState) => void`

**Example:**

```typescript
call.on('state-changed', (state) => {
  switch (state.type) {
    case 'outgoing':
      showCallingUI(state.remotePeerId)
      break
    case 'connecting':
      showConnectingUI()
      break
    case 'connected':
      showActiveCallUI(state.remoteStream)
      break
    case 'ended':
      showEndedUI(state.reason, state.duration)
      break
  }
})
```

#### `remote-track-added`

Emitted when a remote media track is added.

**Handler:** `(track: MediaStreamTrack) => void`

**Example:**

```typescript
const remoteVideo = document.getElementById('remote-video') as HTMLVideoElement

call.on('remote-track-added', (track) => {
  if (!remoteVideo.srcObject) {
    remoteVideo.srcObject = new MediaStream()
  }
  (remoteVideo.srcObject as MediaStream).addTrack(track)
})
```

#### `remote-track-removed`

Emitted when a remote media track is removed.

**Handler:** `(track: MediaStreamTrack) => void`

**Example:**

```typescript
call.on('remote-track-removed', (track) => {
  const stream = remoteVideo.srcObject as MediaStream
  if (stream) {
    stream.removeTrack(track)
  }
})
```

#### `screen-share-started`

Emitted when you start screen sharing.

**Handler:** `(track: MediaStreamTrack) => void`

**Example:**

```typescript
call.on('screen-share-started', (track) => {
  console.log('Started sharing screen')
  showStopSharingButton()
})
```

#### `screen-share-stopped`

Emitted when you stop screen sharing.

**Handler:** `() => void`

**Example:**

```typescript
call.on('screen-share-stopped', () => {
  console.log('Stopped sharing screen')
  hideStopSharingButton()
})
```

#### `remote-screen-share-started`

Emitted when the remote peer starts screen sharing.

**Handler:** `(track: MediaStreamTrack) => void`

**Example:**

```typescript
call.on('remote-screen-share-started', (track) => {
  const remoteVideo = document.getElementById('remote-video') as HTMLVideoElement
  remoteVideo.srcObject = new MediaStream([track])
  showScreenShareIndicator()
})
```

#### `remote-screen-share-stopped`

Emitted when the remote peer stops screen sharing.

**Handler:** `() => void`

**Example:**

```typescript
call.on('remote-screen-share-stopped', () => {
  hideScreenShareIndicator()
})
```

#### `error`

Emitted on call errors.

**Handler:** `(error: CallError) => void`

**Example:**

```typescript
call.on('error', (error) => {
  switch (error.type) {
    case 'peer-unavailable':
      showError(`User ${error.remotePeerId} is not available`)
      break
    case 'connection-failed':
      showError(`Connection failed: ${error.iceState}`)
      break
    case 'timeout':
      showError(`Call timed out after ${error.timeoutMs}ms`)
      break
    case 'media-error':
      showError(`Media error: ${error.reason}`)
      break
  }
})
```

---

## MediaController

Standalone media management for local audio/video streams.

### Factory Function

#### `createMediaController(debug?: boolean): MediaController`

Creates a new MediaController instance.

**Parameters:**
- `debug?: boolean` - Enable debug logging (default: false)

**Returns:** `MediaController`

**Example:**

```typescript
import { createMediaController } from 'webrtc-call-kit'

const mediaController = createMediaController(true)
```

### Methods - Media Acquisition

#### `acquire(constraints: MediaConstraints): Promise<Result<LocalMedia, MediaError>>`

Requests user media (camera/microphone) with specified constraints.

**Parameters:**
- `constraints: MediaConstraints`
  - `audio: boolean | MediaTrackConstraints`
  - `video: boolean | MediaTrackConstraints`

**Returns:** `Promise<Result<LocalMedia, MediaError>>`

**Example:**

```typescript
// Simple constraints
const result = await mediaController.acquire({
  audio: true,
  video: true
})

// Advanced constraints
const hdResult = await mediaController.acquire({
  audio: {
    echoCancellation: true,
    noiseSuppression: true
  },
  video: {
    width: { ideal: 1920 },
    height: { ideal: 1080 },
    facingMode: 'user'
  }
})

if (hdResult.ok) {
  const localVideo = document.getElementById('local-video') as HTMLVideoElement
  localVideo.srcObject = hdResult.value.stream
}
```

#### `acquireScreen(constraints: ScreenShareConstraints): Promise<Result<LocalMedia, MediaError>>`

Requests screen capture with specified constraints.

**Parameters:**
- `constraints: ScreenShareConstraints`
  - `video: boolean` - Include screen video
  - `audio: boolean` - Include system audio
  - `preferCurrentTab?: boolean` - Prefer current browser tab

**Returns:** `Promise<Result<LocalMedia, MediaError>>`

**Example:**

```typescript
const screenResult = await mediaController.acquireScreen({
  video: true,
  audio: true,  // Include system audio
  preferCurrentTab: false
})

if (screenResult.ok) {
  console.log('Screen type:', screenResult.value.screenShareInfo?.displaySurface)
  // 'monitor' | 'window' | 'application' | 'browser'
}
```

#### `switchToCamera(constraints?: MediaConstraints): Promise<Result<LocalMedia, MediaError>>`

Switches from screen sharing to camera.

**Parameters:**
- `constraints?: MediaConstraints` - Optional camera constraints (uses previous if omitted)

**Returns:** `Promise<Result<LocalMedia, MediaError>>`

**Example:**

```typescript
const cameraResult = await mediaController.switchToCamera({
  audio: true,
  video: { width: 640, height: 480 }
})

if (cameraResult.ok) {
  call.stopScreenShare(cameraResult.value)
}
```

#### `switchToScreen(constraints?: ScreenShareConstraints): Promise<Result<LocalMedia, MediaError>>`

Switches from camera to screen sharing.

**Parameters:**
- `constraints?: ScreenShareConstraints` - Optional screen constraints

**Returns:** `Promise<Result<LocalMedia, MediaError>>`

**Example:**

```typescript
const screenResult = await mediaController.switchToScreen({
  video: true,
  audio: false
})

if (screenResult.ok) {
  call.startScreenShare(screenResult.value)
}
```

### Methods - Media State

#### `getLocalMedia(): LocalMedia | null`

Returns the current local media stream.

**Returns:** `LocalMedia | null`

**Example:**

```typescript
const media = mediaController.getLocalMedia()
if (media) {
  console.log('Audio enabled:', media.audioEnabled)
  console.log('Video enabled:', media.videoEnabled)
  console.log('Media type:', media.mediaType)
}
```

#### `getCurrentMediaType(): MediaType`

Returns the current media type.

**Returns:** `MediaType` - `'camera' | 'screen' | 'audio-only'`

**Example:**

```typescript
const type = mediaController.getCurrentMediaType()
console.log('Current media type:', type)
```

#### `isScreenSharing(): boolean`

Returns whether currently screen sharing.

**Returns:** `boolean`

**Example:**

```typescript
if (mediaController.isScreenSharing()) {
  console.log('Currently sharing screen')
}
```

#### `release(): void`

Stops all media tracks and releases resources.

**Example:**

```typescript
// Clean up when done
mediaController.release()
```

### Methods - Audio/Video Control

#### `muteAudio(): void`

Disables the local audio track.

**Example:**

```typescript
muteButton.onclick = () => {
  mediaController.muteAudio()
}
```

#### `unmuteAudio(): void`

Enables the local audio track.

**Example:**

```typescript
unmuteButton.onclick = () => {
  mediaController.unmuteAudio()
}
```

#### `enableVideo(): void`

Enables the local video track.

**Example:**

```typescript
videoOnButton.onclick = () => {
  mediaController.enableVideo()
}
```

#### `disableVideo(): void`

Disables the local video track.

**Example:**

```typescript
videoOffButton.onclick = () => {
  mediaController.disableVideo()
}
```

### Methods - Device Management

#### `getDevices(): Promise<DeviceInfo[]>`

Enumerates all available media input/output devices.

**Returns:** `Promise<DeviceInfo[]>`

**Example:**

```typescript
const devices = await mediaController.getDevices()

const cameras = devices.filter(d => d.kind === 'videoinput')
const microphones = devices.filter(d => d.kind === 'audioinput')
const speakers = devices.filter(d => d.kind === 'audiooutput')

cameras.forEach(camera => {
  console.log(`Camera: ${camera.label} (${camera.deviceId})`)
})
```

#### `setAudioDevice(deviceId: string): Promise<Result<void, MediaError>>`

Switches to a specific audio input device.

**Parameters:**
- `deviceId: string` - Device ID from getDevices()

**Returns:** `Promise<Result<void, MediaError>>`

**Example:**

```typescript
const devices = await mediaController.getDevices()
const microphones = devices.filter(d => d.kind === 'audioinput')

microphoneSelect.onchange = async () => {
  const result = await mediaController.setAudioDevice(microphoneSelect.value)
  if (!result.ok) {
    console.error('Failed to switch microphone:', result.error)
  }
}
```

#### `setVideoDevice(deviceId: string): Promise<Result<void, MediaError>>`

Switches to a specific video input device.

**Parameters:**
- `deviceId: string` - Device ID from getDevices()

**Returns:** `Promise<Result<void, MediaError>>`

**Example:**

```typescript
const devices = await mediaController.getDevices()
const cameras = devices.filter(d => d.kind === 'videoinput')

cameraSelect.onchange = async () => {
  const result = await mediaController.setVideoDevice(cameraSelect.value)
  if (!result.ok) {
    console.error('Failed to switch camera:', result.error)
  }
}
```

### Events

MediaController extends `TypedEventEmitter<MediaControllerEvents>` with the following events:

#### `device-changed`

Emitted when the list of media devices changes (device plugged/unplugged).

**Handler:** `(devices: DeviceInfo[]) => void`

**Example:**

```typescript
mediaController.on('device-changed', (devices) => {
  console.log('Devices updated:', devices.length)
  updateDeviceSelectionUI(devices)
})
```

#### `screen-share-ended`

Emitted when the user manually ends screen sharing (e.g., via browser UI).

**Handler:** `() => void`

**Example:**

```typescript
mediaController.on('screen-share-ended', async () => {
  console.log('User stopped screen sharing')

  // Automatically switch back to camera
  const cameraResult = await mediaController.switchToCamera()
  if (cameraResult.ok && call.getState().type === 'connected') {
    call.stopScreenShare(cameraResult.value)
  }
})
```

#### `media-type-changed`

Emitted when switching between camera and screen.

**Handler:** `(mediaType: MediaType) => void`

**Example:**

```typescript
mediaController.on('media-type-changed', (mediaType) => {
  console.log('Media type changed to:', mediaType)

  if (mediaType === 'screen') {
    showStopSharingButton()
  } else {
    hideStopSharingButton()
  }
})
```

---

## ChatController

Real-time messaging during calls via WebRTC data channels.

### Factory Methods

#### `ChatController.createFromConnection(connection: RTCPeerConnection, peerId: string, debug?: boolean): ChatController`

Creates a ChatController for incoming connections (listener mode).

**Parameters:**
- `connection: RTCPeerConnection` - WebRTC peer connection
- `peerId: string` - Your peer ID
- `debug?: boolean` - Enable debug logging

**Returns:** `ChatController`

**Note:** This is typically called internally by the Call class. Use `call.enableChat()` instead.

#### `ChatController.createForOutgoing(connection: RTCPeerConnection, peerId: string, debug?: boolean): ChatController`

Creates a ChatController for outgoing connections (initiator mode).

**Parameters:**
- `connection: RTCPeerConnection` - WebRTC peer connection
- `peerId: string` - Your peer ID
- `debug?: boolean` - Enable debug logging

**Returns:** `ChatController`

**Note:** This is typically called internally by the Call class. Use `call.enableChat()` instead.

### Methods - State

#### `getState(): ChatState`

Returns the current chat state.

**Returns:** `ChatState`
- `messages: ChatMessage[]` - All messages in the conversation
- `isTyping: boolean` - Whether the remote user is typing
- `connectionState: ChatConnectionState` - Data channel state
- `unreadCount: number` - Number of unread messages

**Example:**

```typescript
const state = chat.getState()

console.log('Total messages:', state.messages.length)
console.log('Unread messages:', state.unreadCount)
console.log('Remote is typing:', state.isTyping)
console.log('Connection state:', state.connectionState)

state.messages.forEach(msg => {
  console.log(`[${msg.senderId}] ${msg.content} (${msg.status})`)
})
```

### Methods - Messaging

#### `sendMessage(content: string): void`

Sends a text message to the remote peer.

**Parameters:**
- `content: string` - Message text

**Valid States:** Data channel must be `open`

**Example:**

```typescript
const messageInput = document.getElementById('message-input') as HTMLInputElement
const sendButton = document.getElementById('send-button')

sendButton.onclick = () => {
  const text = messageInput.value.trim()
  if (text) {
    chat.sendMessage(text)
    messageInput.value = ''
  }
}

// Send on Enter key
messageInput.onkeypress = (e) => {
  if (e.key === 'Enter') {
    const text = messageInput.value.trim()
    if (text) {
      chat.sendMessage(text)
      messageInput.value = ''
    }
  }
}
```

#### `startTyping(): void`

Indicates that the user is typing. Auto-stops after 3 seconds of inactivity.

**Example:**

```typescript
const messageInput = document.getElementById('message-input') as HTMLInputElement

messageInput.oninput = () => {
  chat.startTyping()
}
```

#### `stopTyping(): void`

Explicitly stops the typing indicator.

**Example:**

```typescript
messageInput.onblur = () => {
  chat.stopTyping()
}
```

#### `markAsRead(): void`

Marks all messages as read, resetting the unread count to zero.

**Example:**

```typescript
// Mark as read when chat window gains focus
chatWindow.onfocus = () => {
  chat.markAsRead()
}
```

#### `destroy(): void`

Closes the data channel and cleans up all resources.

**Example:**

```typescript
// Clean up when call ends
call.on('state-changed', (state) => {
  if (state.type === 'ended') {
    const chat = call.getChatController()
    if (chat) {
      chat.destroy()
    }
  }
})
```

### Events

ChatController extends `TypedEventEmitter<ChatEvents>` with the following events:

#### `message-received`

Emitted when receiving a text message from the remote peer.

**Handler:** `(message: ChatMessage) => void`

**Example:**

```typescript
chat.on('message-received', (message) => {
  displayMessage(message.content, message.senderId, message.timestamp)

  // Show notification if chat is not focused
  if (!isChatFocused()) {
    showNotification(`New message: ${message.content}`)
  }
})

function displayMessage(content: string, sender: string, timestamp: number) {
  const chatContainer = document.getElementById('chat-messages')
  const messageElement = document.createElement('div')
  const time = new Date(timestamp).toLocaleTimeString()
  messageElement.innerHTML = `
    <div class="message">
      <span class="sender">${sender}</span>
      <span class="time">${time}</span>
      <p>${content}</p>
    </div>
  `
  chatContainer.appendChild(messageElement)
  chatContainer.scrollTop = chatContainer.scrollHeight
}
```

#### `message-sent`

Emitted after successfully sending a message.

**Handler:** `(message: ChatMessage) => void`

**Example:**

```typescript
chat.on('message-sent', (message) => {
  displayMessage(message.content, 'You', message.timestamp)
})
```

#### `message-status-changed`

Emitted when a message status changes.

**Handler:** `(messageId: string, status: MessageStatus) => void`

**MessageStatus:** `'sending' | 'sent' | 'delivered' | 'failed'`

**Example:**

```typescript
chat.on('message-status-changed', (messageId, status) => {
  const messageElement = document.querySelector(`[data-message-id="${messageId}"]`)
  if (messageElement) {
    messageElement.setAttribute('data-status', status)

    if (status === 'failed') {
      messageElement.classList.add('failed')
      showRetryButton(messageId)
    }
  }
})
```

#### `typing-changed`

Emitted when the remote user starts or stops typing.

**Handler:** `(event: TypingEvent) => void`

**TypingEvent:**
- `isTyping: boolean`
- `senderId: string`
- `timestamp: number`

**Example:**

```typescript
const typingIndicator = document.getElementById('typing-indicator')

chat.on('typing-changed', (event) => {
  if (event.isTyping) {
    typingIndicator.textContent = `${event.senderId} is typing...`
    typingIndicator.style.display = 'block'
  } else {
    typingIndicator.style.display = 'none'
  }
})
```

#### `connection-state-changed`

Emitted when the data channel state changes.

**Handler:** `(state: ChatConnectionState) => void`

**ChatConnectionState:** `'connecting' | 'open' | 'closed' | 'error'`

**Example:**

```typescript
chat.on('connection-state-changed', (state) => {
  console.log('Chat connection state:', state)

  switch (state) {
    case 'connecting':
      showChatStatus('Connecting...')
      break
    case 'open':
      showChatStatus('Chat ready')
      enableMessageInput()
      break
    case 'closed':
      showChatStatus('Chat disconnected')
      disableMessageInput()
      break
    case 'error':
      showChatStatus('Chat error')
      disableMessageInput()
      break
  }
})
```

#### `error`

Emitted on data channel errors.

**Handler:** `(error: Error) => void`

**Example:**

```typescript
chat.on('error', (error) => {
  console.error('Chat error:', error)
  showError('Failed to send message. Please try again.')
})
```

---

## Type Definitions

### CallState

Discriminated union representing the current state of a call.

```typescript
type CallState =
  | {
      type: 'idle'
    }
  | {
      type: 'outgoing'
      remotePeerId: string
      startedAt: number
    }
  | {
      type: 'incoming'
      remotePeerId: string
      receivedAt: number
    }
  | {
      type: 'connecting'
      remotePeerId: string
    }
  | {
      type: 'connected'
      remotePeerId: string
      connectedAt: number
      remoteStream: MediaStream
    }
  | {
      type: 'ended'
      remotePeerId: string
      reason: CallEndReason
      endedAt: number
      duration?: number
    }
```

### CallEndReason

```typescript
type CallEndReason =
  | 'completed'   // Normal hangup
  | 'rejected'    // Recipient declined
  | 'cancelled'   // Caller cancelled before answer
  | 'timeout'     // No answer within time limit
  | 'failed'      // Technical failure
```

### LocalMedia

```typescript
interface LocalMedia {
  readonly stream: MediaStream
  readonly audioEnabled: boolean
  readonly videoEnabled: boolean
  readonly audioDeviceId?: string
  readonly videoDeviceId?: string
  readonly mediaType: MediaType
  readonly screenShareInfo?: ScreenShareInfo
}
```

### MediaConstraints

```typescript
interface MediaConstraints {
  audio: boolean | MediaTrackConstraints
  video: boolean | MediaTrackConstraints
}
```

### DeviceInfo

```typescript
interface DeviceInfo {
  readonly deviceId: string
  readonly label: string
  readonly kind: DeviceKind
}

type DeviceKind = 'audioinput' | 'videoinput' | 'audiooutput'
```

### MediaType

```typescript
type MediaType = 'camera' | 'screen' | 'audio-only'
```

### ScreenShareConstraints

```typescript
interface ScreenShareConstraints {
  video: boolean
  audio: boolean  // System audio
  preferCurrentTab?: boolean
}
```

### ScreenShareInfo

```typescript
interface ScreenShareInfo {
  readonly isScreenShare: boolean
  readonly mediaType: MediaType
  readonly displaySurface?: 'monitor' | 'window' | 'application' | 'browser'
}
```

### ChatMessage

```typescript
interface ChatMessage {
  readonly id: string
  readonly type: MessageType
  readonly content: string
  readonly timestamp: number
  readonly status: MessageStatus
  readonly senderId: string
}

type MessageType = 'text' | 'typing-start' | 'typing-stop' | 'file-transfer-offer'

type MessageStatus = 'sending' | 'sent' | 'delivered' | 'failed'
```

### ChatState

```typescript
interface ChatState {
  readonly messages: ChatMessage[]
  readonly isTyping: boolean
  readonly connectionState: ChatConnectionState
  readonly unreadCount: number
}

type ChatConnectionState = 'connecting' | 'open' | 'closed' | 'error'
```

### TypingEvent

```typescript
interface TypingEvent {
  readonly isTyping: boolean
  readonly senderId: string
  readonly timestamp: number
}
```

---

## Error Handling

### Error Types

#### CallError

All call-related errors.

```typescript
type CallError =
  | {
      type: 'permission-denied'
      constraint: MediaConstraintType
    }
  | {
      type: 'device-not-found'
      deviceKind: DeviceKind
      deviceId?: string
    }
  | {
      type: 'peer-unavailable'
      remotePeerId: string
    }
  | {
      type: 'connection-failed'
      iceState: IceConnectionState
      reason?: string
    }
  | {
      type: 'signaling-error'
      originalError: Error
    }
  | {
      type: 'media-error'
      trackKind: TrackKind
      reason: string
    }
  | {
      type: 'timeout'
      remotePeerId: string
      timeoutMs: number
    }
  | {
      type: 'unknown'
      originalError: Error
    }
```

#### MediaError

Subset of CallError for media-related errors.

```typescript
type MediaError = Extract<CallError, {
  type: 'permission-denied' | 'device-not-found' | 'media-error' | 'unknown'
}>
```

#### ClientError

Subset of CallError for client-related errors.

```typescript
type ClientError = Extract<CallError, { type: 'signaling-error' | 'unknown' }>
```

### Error Handling Patterns

#### Pattern 1: Result Type Checking

```typescript
import { isResultOk, isResultError } from 'webrtc-call-kit'

const result = await mediaController.acquire({ audio: true, video: true })

if (isResultOk(result)) {
  // Success path
  const media = result.value
  console.log('Media acquired:', media)
} else {
  // Error path
  const error = result.error
  console.error('Failed:', error)
}
```

#### Pattern 2: Switch on Error Type

```typescript
const result = await mediaController.acquire({ audio: true, video: true })

if (!result.ok) {
  switch (result.error.type) {
    case 'permission-denied':
      showPermissionDeniedUI(result.error.constraint)
      break
    case 'device-not-found':
      showDeviceNotFoundUI(result.error.deviceKind)
      break
    case 'media-error':
      showMediaErrorUI(result.error.trackKind, result.error.reason)
      break
    case 'unknown':
      showUnknownErrorUI(result.error.originalError)
      break
  }
}
```

#### Pattern 3: Event-Based Error Handling

```typescript
call.on('error', (error) => {
  switch (error.type) {
    case 'peer-unavailable':
      showError(`User ${error.remotePeerId} is offline`)
      break
    case 'connection-failed':
      showError(`Connection failed: ${error.iceState}`)
      if (error.reason) {
        console.error('Reason:', error.reason)
      }
      break
    case 'timeout':
      showError(`Call timed out after ${error.timeoutMs}ms`)
      break
    default:
      showError('An error occurred')
  }
})
```

#### Pattern 4: Graceful Fallback

```typescript
async function setupCall() {
  // Try HD video first
  let mediaResult = await mediaController.acquire({
    audio: true,
    video: { width: 1920, height: 1080 }
  })

  // Fallback to SD video
  if (!mediaResult.ok) {
    mediaResult = await mediaController.acquire({
      audio: true,
      video: { width: 640, height: 480 }
    })
  }

  // Fallback to audio only
  if (!mediaResult.ok) {
    mediaResult = await mediaController.acquire({
      audio: true,
      video: false
    })
  }

  if (mediaResult.ok) {
    const call = client.call('remote-peer-id', mediaResult.value)
    return call
  } else {
    throw new Error('Failed to acquire any media')
  }
}
```

### Helper Functions

#### `isResultOk<T, E>(result: Result<T, E>): result is { ok: true; value: T }`

Type guard to check if a Result is successful.

**Example:**

```typescript
if (isResultOk(result)) {
  // TypeScript knows result.value exists
  console.log(result.value)
}
```

#### `isResultError<T, E>(result: Result<T, E>): result is { ok: false; error: E }`

Type guard to check if a Result is an error.

**Example:**

```typescript
if (isResultError(result)) {
  // TypeScript knows result.error exists
  console.error(result.error)
}
```

#### `createMediaError(type, details): MediaError`

Factory function to create MediaError instances.

#### `createCallError(type, details): CallError`

Factory function to create CallError instances.

#### `createClientError(type, details): ClientError`

Factory function to create ClientError instances.

---

## Event System

All classes use a typed event emitter system for type-safe event handling.

### Event Emitter Pattern

```typescript
interface TypedEventEmitter<Events> {
  on<K extends keyof Events>(event: K, handler: Events[K]): void
  off<K extends keyof Events>(event: K, handler: Events[K]): void
  once<K extends keyof Events>(event: K, handler: Events[K]): void
  emit<K extends keyof Events>(event: K, ...args: Parameters<Events[K]>): void
}
```

### Event Handler Registration

```typescript
// Register event handler
call.on('state-changed', (state) => {
  console.log('State:', state.type)
})

// Register one-time handler
call.once('state-changed', (state) => {
  console.log('This will only fire once')
})

// Remove specific handler
const handler = (state) => console.log(state)
call.on('state-changed', handler)
call.off('state-changed', handler)
```

### All Event Types

#### CallClientEvents

```typescript
interface CallClientEvents {
  'incoming-call': (call: Call) => void
  'error': (error: ClientError) => void
  'signaling-state-changed': (state: SignalingState) => void
}
```

#### CallEvents

```typescript
interface CallEvents {
  'state-changed': (state: CallState) => void
  'remote-track-added': (track: MediaStreamTrack) => void
  'remote-track-removed': (track: MediaStreamTrack) => void
  'screen-share-started': (track: MediaStreamTrack) => void
  'screen-share-stopped': () => void
  'remote-screen-share-started': (track: MediaStreamTrack) => void
  'remote-screen-share-stopped': () => void
  'error': (error: CallError) => void
}
```

#### MediaControllerEvents

```typescript
interface MediaControllerEvents {
  'device-changed': (devices: DeviceInfo[]) => void
  'screen-share-ended': () => void
  'media-type-changed': (mediaType: MediaType) => void
}
```

#### ChatEvents

```typescript
interface ChatEvents {
  'message-received': (message: ChatMessage) => void
  'message-sent': (message: ChatMessage) => void
  'message-status-changed': (messageId: string, status: MessageStatus) => void
  'typing-changed': (event: TypingEvent) => void
  'connection-state-changed': (state: ChatConnectionState) => void
  'error': (error: Error) => void
}
```

---

## Complete Example

Full example demonstrating all major features:

```typescript
import {
  CallClient,
  createMediaController,
  isResultOk,
  type Call,
  type ChatController
} from 'webrtc-call-kit'

// Initialize
const clientResult = await CallClient.create({ debug: true })
if (!clientResult.ok) {
  throw new Error('Failed to create client')
}
const client = clientResult.value
const mediaController = createMediaController(true)

console.log('My peer ID:', client.peerId)

// Get user media
const mediaResult = await mediaController.acquire({ audio: true, video: true })
if (!mediaResult.ok) {
  console.error('Failed to get media:', mediaResult.error)
  process.exit(1)
}

// Make a call
function makeCall(remotePeerId: string) {
  const call = client.call(remotePeerId, mediaResult.value)
  setupCallHandlers(call)
}

// Handle incoming calls
client.on('incoming-call', (call) => {
  console.log('Incoming call from:', call.remotePeerId)

  // Accept automatically (or show UI)
  call.accept(mediaResult.value)
  setupCallHandlers(call)
})

// Setup call event handlers
function setupCallHandlers(call: Call) {
  let chat: ChatController | null = null

  call.on('state-changed', (state) => {
    console.log('Call state:', state.type)

    if (state.type === 'connected') {
      // Enable chat
      chat = call.enableChat()
      if (chat) {
        setupChatHandlers(chat)
      }

      // Display remote video
      const remoteVideo = document.getElementById('remote-video') as HTMLVideoElement
      remoteVideo.srcObject = state.remoteStream
    }

    if (state.type === 'ended') {
      console.log('Call ended:', state.reason)
      if (state.duration) {
        console.log('Duration:', state.duration, 'ms')
      }
    }
  })

  call.on('remote-track-added', (track) => {
    console.log('Remote track added:', track.kind)
  })

  call.on('remote-screen-share-started', (track) => {
    console.log('Remote started screen sharing')
    const remoteVideo = document.getElementById('remote-video') as HTMLVideoElement
    remoteVideo.srcObject = new MediaStream([track])
  })

  call.on('remote-screen-share-stopped', () => {
    console.log('Remote stopped screen sharing')
  })

  call.on('error', (error) => {
    console.error('Call error:', error)
  })
}

// Setup chat handlers
function setupChatHandlers(chat: ChatController) {
  chat.on('message-received', (message) => {
    console.log('Message from', message.senderId, ':', message.content)
    displayMessage(message)
  })

  chat.on('message-sent', (message) => {
    console.log('Message sent:', message.content)
    displayMessage(message)
  })

  chat.on('typing-changed', (event) => {
    if (event.isTyping) {
      console.log(event.senderId, 'is typing...')
    } else {
      console.log(event.senderId, 'stopped typing')
    }
  })

  chat.on('connection-state-changed', (state) => {
    console.log('Chat connection:', state)
  })
}

// UI event handlers
document.getElementById('start-screen-share')?.addEventListener('click', async () => {
  const screenResult = await mediaController.switchToScreen({
    video: true,
    audio: true
  })

  if (isResultOk(screenResult)) {
    // Get active call
    const call = getActiveCall()
    if (call?.getState().type === 'connected') {
      call.startScreenShare(screenResult.value)
    }
  }
})

document.getElementById('stop-screen-share')?.addEventListener('click', async () => {
  const cameraResult = await mediaController.switchToCamera()

  if (isResultOk(cameraResult)) {
    const call = getActiveCall()
    if (call?.getState().type === 'connected') {
      call.stopScreenShare(cameraResult.value)
    }
  }
})

document.getElementById('send-message')?.addEventListener('click', () => {
  const input = document.getElementById('message-input') as HTMLInputElement
  const chat = getActiveCall()?.getChatController()

  if (chat && input.value.trim()) {
    chat.sendMessage(input.value.trim())
    input.value = ''
  }
})

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
  client.destroy()
  mediaController.release()
})

function displayMessage(message: any) {
  const chatContainer = document.getElementById('chat-messages')
  const msgEl = document.createElement('div')
  msgEl.textContent = `${message.senderId}: ${message.content}`
  chatContainer?.appendChild(msgEl)
}

function getActiveCall(): Call | null {
  // Implementation depends on your app structure
  return null
}
```

---

## Best Practices

1. **Always check Result types** - Never assume operations succeed
2. **Clean up resources** - Call `destroy()` and `release()` when done
3. **Use typed state machines** - Pattern match on state types
4. **Handle all error types** - Switch on error.type for comprehensive coverage
5. **Listen to state changes** - React to events rather than polling
6. **Validate states before actions** - Check state before calling methods
7. **Graceful degradation** - Fallback to lower quality media if needed
8. **Timeout handling** - Set appropriate timeout values for your use case
9. **Device enumeration** - Always get fresh device list before showing UI
10. **Unregister event handlers** - Use `off()` to prevent memory leaks

---

## License

MIT
