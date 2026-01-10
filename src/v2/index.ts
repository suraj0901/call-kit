/**
 * WebRTC Call Kit V2 - Public API
 */

export { WebRTCKit } from './webrtc-kit';
export type { WebRTCKitConfig } from './webrtc-kit';

export type {
  OutgoingCall,
  IncomingCall,
  ConnectedCall,
  EndedCall,
} from './call/call';

export type {
  CallId,
  PeerId,
  MessageId,
  DeviceId,
  TraceId,
} from './types/branded';

export {
  createCallId,
  createPeerId,
  createMessageId,
  createDeviceId,
  createTraceId,
} from './types/branded';

export type {
  CallState,
  MediaState,
  DeviceInfo,
  EndReason,
  MediaType,
} from './types/state';

export type { ChatState, ChatMessage, MessageStatus } from './types/chat-state';

export type { KitState } from './types/kit-state';

export type { Action, CallAction, MediaAction, ChatAction } from './types/action';

export type { Result, Success, Failure } from './types/result';
export { success, failure, isSuccess, isFailure, unwrap, unwrapOr } from './types/result';

export type { StateUpdate, StateListener, ActionListener } from './store/store';
