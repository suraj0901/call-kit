# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-01-09

### Added
- Initial release of CallKit WebRTC abstraction library
- Core call management with type-safe state machine
- MediaController for local media stream management
- CallClient for peer connection and call orchestration
- Screen sharing support with seamless switching
- In-call chat via WebRTC data channels
- Comprehensive error handling with typed errors
- Full TypeScript support with discriminated unions
- Event-driven architecture with typed events
- Debug logging system
- Comprehensive documentation and examples

### Features
- 1:1 audio/video calls using PeerJS
- Screen capture and sharing
- Real-time text messaging during calls
- Device management (camera, microphone switching)
- Call state management (idle, outgoing, incoming, connecting, connected, ended)
- Media controls (mute, unmute, video enable/disable)
- Typing indicators and message status tracking
- Browser compatibility with graceful fallbacks

### Dependencies
- Requires PeerJS ^1.4.7 as peer dependency
- Built with TypeScript 5.0+
- Supports modern browsers with WebRTC support