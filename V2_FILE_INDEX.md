# V2 File Index - Quick Navigation

## 📚 Start Here

1. [IMPLEMENTATION_COMPLETE.md](IMPLEMENTATION_COMPLETE.md) - Overview of what was built
2. [V2_SUMMARY.md](V2_SUMMARY.md) - Detailed implementation summary
3. [MIGRATION_V2.md](MIGRATION_V2.md) - How to migrate from V1 to V2

## 🏗️ Architecture Documentation

- [src/v2/README.md](src/v2/README.md) - Technical architecture deep dive
- [docs/v2-architecture.md](docs/v2-architecture.md) - Visual diagrams and flows
- [examples/v2/README.md](examples/v2/README.md) - Framework integration patterns
- [examples/v2/comparison.md](examples/v2/comparison.md) - V1 vs V2 side-by-side

## 💻 Source Code

### Entry Point
- [src/v2/index.ts](src/v2/index.ts) - Public API exports
- [src/v2/webrtc-kit.ts](src/v2/webrtc-kit.ts) - Main WebRTCKit class

### Type System (Make Illegal States Unrepresentable)
- [src/v2/types/branded.ts](src/v2/types/branded.ts) - PeerId, CallId, etc.
- [src/v2/types/phantom.ts](src/v2/types/phantom.ts) - Resource lifecycle types
- [src/v2/types/result.ts](src/v2/types/result.ts) - Result<T, E> for errors
- [src/v2/types/state.ts](src/v2/types/state.ts) - Call/Media state
- [src/v2/types/chat-state.ts](src/v2/types/chat-state.ts) - Chat state
- [src/v2/types/kit-state.ts](src/v2/types/kit-state.ts) - Global state
- [src/v2/types/action.ts](src/v2/types/action.ts) - All action types

### State Management
- [src/v2/store/store.ts](src/v2/store/store.ts) - Central store with subscriptions
- [src/v2/store/reducer.ts](src/v2/store/reducer.ts) - Pure state reducer

### Call Management (Type-Safe State Machine)
- [src/v2/call/call.ts](src/v2/call/call.ts) - Base Call<S> class
- [src/v2/call/incoming-call.ts](src/v2/call/incoming-call.ts) - accept() / reject()
- [src/v2/call/outgoing-call.ts](src/v2/call/outgoing-call.ts) - waitForAnswer() / cancel()
- [src/v2/call/connected-call.ts](src/v2/call/connected-call.ts) - hangup() / enableChat()
- [src/v2/call/ended-call.ts](src/v2/call/ended-call.ts) - Read-only info

### Controllers
- [src/v2/media/media-controller.ts](src/v2/media/media-controller.ts) - Device management
- [src/v2/chat/chat-controller.ts](src/v2/chat/chat-controller.ts) - Messaging

## 🧪 Tests

- [src/v2/__tests__/illegal-states.test.ts](src/v2/__tests__/illegal-states.test.ts) - Type safety tests
- [src/v2/__tests__/store.test.ts](src/v2/__tests__/store.test.ts) - State management tests

## 📖 Examples

- [examples/v2/react-example.tsx](examples/v2/react-example.tsx) - Complete React app
