export interface CallClientConfig {
  peerId?: string
  debug?: boolean
  timeout?: number
  peerOptions?: Record<string, unknown>
}