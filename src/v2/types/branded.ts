/**
 * Branded types - make primitive types nominally typed
 * to prevent accidental mixing of semantically different values
 */

declare const __brand: unique symbol;

type Brand<T, B> = T & { readonly [__brand]: B };

export type CallId = Brand<string, 'CallId'>;
export type PeerId = Brand<string, 'PeerId'>;
export type MessageId = Brand<string, 'MessageId'>;
export type DeviceId = Brand<string, 'DeviceId'>;
export type TraceId = Brand<string, 'TraceId'>;

export function createCallId(value: string): CallId {
  return value as CallId;
}

export function createPeerId(value: string): PeerId {
  return value as PeerId;
}

export function createMessageId(value: string): MessageId {
  return value as MessageId;
}

export function createDeviceId(value: string): DeviceId {
  return value as DeviceId;
}

export function createTraceId(): TraceId {
  return `trace-${Date.now()}-${Math.random().toString(36)}` as TraceId;
}
