# V2 Architecture Visualization

## System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                      User Application                           │
│                  (React / Vue / Svelte / etc.)                  │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         │ Uses single API:
                         │ - WebRTCKit.create()
                         │ - kit.call()
                         │ - kit.subscribe()
                         │
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│                        WebRTCKit                                │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │ Public API                                                │  │
│  │ - id: PeerId                                             │  │
│  │ - call(peer): OutgoingCall                               │  │
│  │ - on('incoming-call', handler)                           │  │
│  │ - subscribe(listener): Unsubscribe                       │  │
│  │ - media: MediaController                                 │  │
│  │ - getState(): KitState                                   │  │
│  └──────────────────────────────────────────────────────────┘  │
└───────────────┬─────────────────────────────┬───────────────────┘
                │                             │
                ▼                             ▼
┌───────────────────────────┐   ┌─────────────────────────────┐
│    MediaController        │   │         Store               │
│  - acquire()              │   │  ┌───────────────────────┐  │
│  - setAudioEnabled()      │   │  │   Current State       │  │
│  - setVideoEnabled()      │   │  │   ┌──────────────┐    │  │
│  - useAudioDevice()       │   │  │   │ call: {...}  │    │  │
│  - useVideoDevice()       │   │  │   │ media: {...} │    │  │
│  - getState()             │   │  │   │ chat: {...}  │    │  │
│  - getDevices()           │   │  │   │ devices: []  │    │  │
│                           │   │  │   └──────────────┘    │  │
│  Dispatches Actions:      │   │  └───────────────────────┘  │
│  - media/audio-toggled    │   │                             │
│  - media/device-changed   │   │  Subscribers: Set<Listener> │
│  - devices/list-updated   │   │  Actions: Set<Listener>     │
└───────────────┬───────────┘   └────────────┬────────────────┘
                │                            │
                │ Calls dispatch()           │
                └────────────────────────────┘
                                 │
                                 │ dispatch(action, reducer)
                                 ▼
                ┌────────────────────────────────┐
                │        Root Reducer            │
                │                                │
                │  function(state, action) {     │
                │    switch (action.type) {      │
                │      case 'call/initiated':    │
                │        return { ...state,      │
                │          call: { type:         │
                │            'outgoing', ... }   │
                │        }                       │
                │      case 'media/audio-..':    │
                │        return { ...state,      │
                │          media: { audio:       │
                │            { enabled: ... }}}  │
                │      // ...                    │
                │    }                           │
                │  }                             │
                └────────────────────────────────┘
```

## Type System Enforcement

```
User Code                Type System                Runtime
─────────────────────────────────────────────────────────────
const outgoing =         OutgoingCall type          Call<'outgoing'>
  await kit.call()       - waitForAnswer() ✓        instance created
                         - cancel() ✓
                         - accept() ✗ NOT AVAILABLE
                         - hangup() ✗ NOT AVAILABLE

outgoing.hangup()        TYPE ERROR                 ❌ Never runs
                         ^^^^^^^^^^^
                         Property 'hangup' does
                         not exist on type
                         'OutgoingCall'

const connected =        ConnectedCall type         Call<'connected'>
  await outgoing         - hangup() ✓               instance created
    .waitForAnswer()     - enableChat() ✓
                         - getRemoteStream() ✓
                         - accept() ✗ NOT AVAILABLE
                         - cancel() ✗ NOT AVAILABLE

connected.hangup()       ✓ Type checks             Executes safely
```

## State Flow Diagram

```
User Action → Action Dispatch → Reducer → New State → Notify Subscribers
     │              │              │          │              │
     │              │              │          │              └→ React
     │              │              │          │                 setState()
     │              │              │          │
     │              │              │          └────────────────→ Vue
     │              │              │                             reactive()
     │              │              │
     │              │              └──────────────────────────→ Svelte
     │              │                                            writable()
     │              │
     │              └─────────────────────────────────────────→ Analytics
     │                                                           track()
     │
     └────────────────────────────────────────────────────────→ Logs
                                                                 console.log()
```

## Call Lifecycle State Machine

```
                          ┌─────────┐
                          │  idle   │
                          └────┬────┘
                               │
                    ┌──────────┴──────────┐
                    │                     │
              kit.call()           'incoming-call'
                    │                  event
                    ▼                     ▼
              ┌──────────┐         ┌──────────┐
              │ outgoing │         │ incoming │
              └────┬─────┘         └────┬─────┘
                   │                    │
            waitForAnswer()        accept(media)
                   │                    │
                   │    ┌───────────────┘
                   │    │
                   ▼    ▼
              ┌─────────────┐
              │ connecting  │
              └──────┬──────┘
                     │
              connection established
                     │
                     ▼
              ┌─────────────┐
              │  connected  │──────┐ enableChat()
              │             │      │
              │ - hangup()  │      ▼
              │ - chat      │  ┌────────────────┐
              │ - stream    │  │ ConnectedCall  │
              └──────┬──────┘  │  WithChat      │
                     │         └────────────────┘
                  hangup()
                     │
                     ▼
              ┌─────────────┐
              │   ended     │
              │             │
              │ - reason    │
              │ - duration  │
              └─────────────┘

Legend:
  ┌───────┐
  │ State │  = Discriminated union variant
  └───────┘

  action() = Method that triggers transition

  Type<S>  = Generic type parameter enforces valid methods
```

## Type Hierarchy

```
Call<S extends CallStateType>
├── Base methods (all states):
│   ├── getCallId(): CallId
│   └── getRemotePeerId(): PeerId
│
├── Call<'outgoing'> = OutgoingCall
│   ├── waitForAnswer(options?): Promise<ConnectedCall>
│   └── cancel(): Promise<EndedCall>
│
├── Call<'incoming'> = IncomingCall
│   ├── accept(media): Promise<ConnectedCall>
│   └── reject(reason): Promise<EndedCall>
│
├── Call<'connected'> = ConnectedCall
│   ├── hangup(): Promise<EndedCall>
│   ├── enableChat(): Promise<ConnectedCallWithChat>
│   └── getRemoteStream(): MediaStream
│
└── Call<'ended'> = EndedCall
    ├── getReason(): EndReason
    └── getDuration(): number | undefined

Branded Types:
├── PeerId = string & { __brand: 'PeerId' }
├── CallId = string & { __brand: 'CallId' }
├── MessageId = string & { __brand: 'MessageId' }
└── DeviceId = string & { __brand: 'DeviceId' }

Result Types:
├── Result<T, E> = Success<T> | Failure<E>
├── Success<T> = { ok: true, value: T }
└── Failure<E> = { ok: false, error: E }
```

## Data Flow: Making a Call

```
1. User calls kit.call(peerId)
   │
   ├→ WebRTCKit creates CallId
   │
   ├→ Creates OutgoingCallImpl instance
   │
   ├→ Dispatches 'call/initiated' action
   │     │
   │     ├→ Store runs rootReducer(state, action)
   │     │     │
   │     │     └→ Returns new state with call: { type: 'outgoing', ... }
   │     │
   │     ├→ Store notifies all subscribers
   │     │     │
   │     │     ├→ React component: setState(update.current)
   │     │     ├→ Analytics: track('call/initiated')
   │     │     └→ Logger: log(action)
   │     │
   │     └→ UI re-renders with new state
   │
   └→ Returns OutgoingCall to user

2. User calls outgoing.waitForAnswer()
   │
   ├→ Returns Promise
   │
   ├→ Subscribes to store updates
   │
   ├→ Waits for 'call/connected' action
   │     │
   │     └→ When received: resolves with ConnectedCall
   │
   └→ If timeout: dispatches 'call/ended' and rejects

3. User calls connected.hangup()
   │
   ├→ Dispatches 'call/ended' action
   │
   ├→ Store updates state to { type: 'ended', reason: 'completed', ... }
   │
   ├→ Subscribers notified
   │
   └→ Returns EndedCall instance
```

## Framework Integration Pattern

```
┌──────────────────────────────────────────────────────────┐
│                    Framework Layer                        │
│  (React, Vue, Svelte - each has 1 custom hook/composable)│
└───────────────────────┬──────────────────────────────────┘
                        │
                        │ Subscribes to state changes
                        │
                        ▼
┌──────────────────────────────────────────────────────────┐
│                   WebRTCKit Store                        │
│                                                          │
│  ┌────────────────────────────────────────────────────┐ │
│  │              State Object                          │ │
│  │  {                                                 │ │
│  │    peerId: PeerId,                                │ │
│  │    call: CallState,     ◄─────────────────────┐  │ │
│  │    media: MediaState,   ◄──────────┐          │  │ │
│  │    chat: ChatState,     ◄───────┐  │          │  │ │
│  │    devices: DeviceInfo[]        │  │          │  │ │
│  │  }                              │  │          │  │ │
│  └──────────────────────────────────┼──┼──────────┼──┘ │
│                                     │  │          │    │
│  When any action dispatched:        │  │          │    │
│  1. Run reducer                     │  │          │    │
│  2. Update state ───────────────────┴──┴──────────┘    │
│  3. Notify all subscribers ──────┐                     │
└────────────────────────────────────┼─────────────────────┘
                                     │
                    ┌────────────────┴─────────────────┐
                    │                                  │
                    ▼                                  ▼
           ┌─────────────────┐             ┌──────────────────┐
           │  React Hook     │             │  Vue Composable  │
           │  setState(...)  │             │  state.value=..  │
           └────────┬────────┘             └────────┬─────────┘
                    │                                │
                    │ Component re-renders           │ Component updates
                    │                                │
                    ▼                                ▼
              UI updates                       UI updates
```

## Key Benefits Visualization

```
┌─────────────────────────────────────────────────────────────┐
│                    V1 (Old)                                 │
├─────────────────────────────────────────────────────────────┤
│  User Code                                                  │
│    │                                                        │
│    ├─→ CallClient ──→ call.hangup() ─→ ❌ Runtime Error    │
│    │                   (if wrong state)                     │
│    │                                                        │
│    ├─→ MediaController ──→ Separate state                  │
│    │                                                        │
│    └─→ ChatController ──→ Another separate state           │
│                                                             │
│  Problems:                                                  │
│  ❌ Runtime errors                                          │
│  ❌ Scattered state                                         │
│  ❌ Manual sync needed                                      │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                    V2 (New)                                 │
├─────────────────────────────────────────────────────────────┤
│  User Code                                                  │
│    │                                                        │
│    └─→ WebRTCKit                                           │
│          │                                                  │
│          ├─→ Type System ──→ outgoing.hangup()             │
│          │                   ❌ COMPILE ERROR               │
│          │                   (prevents invalid calls)       │
│          │                                                  │
│          ├─→ Single Store ──→ One state object             │
│          │                                                  │
│          └─→ subscribe() ──→ One subscription              │
│                                                             │
│  Benefits:                                                  │
│  ✅ Compile-time safety                                     │
│  ✅ Centralized state                                       │
│  ✅ Automatic sync                                          │
└─────────────────────────────────────────────────────────────┘
```

## Testing Pyramid

```
                    ┌──────────────┐
                    │  E2E Tests   │ ← Browser automation
                    │ (Playwright) │   Full user flows
                    └──────────────┘
                  /                  \
                /                      \
          ┌────────────────────────────────┐
          │    Integration Tests           │ ← Store + Reducers
          │  - State transitions           │   + Call instances
          │  - Subscriber notifications    │
          └────────────────────────────────┘
        /                                    \
      /                                        \
┌─────────────────────────────────────────────────┐
│           Unit Tests                            │ ← Pure functions
│  - Reducer functions (pure)                     │   Type tests
│  - Type safety (@ts-expect-error tests)         │   Fast
│  - Branded type creation                        │
│  - Result type utilities                        │
└─────────────────────────────────────────────────┘

Most tests are at the bottom (fast, isolated)
Fewer tests at the top (slow, integrated)
```

This architecture ensures:
- **Type Safety**: Illegal operations caught at compile time
- **Simplicity**: One entry point, one subscription
- **Testability**: Pure functions, predictable state
- **Framework Agnostic**: Works with any reactive system
- **Debuggability**: Action log + time-travel
