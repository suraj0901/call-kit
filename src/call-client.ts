import Peer from 'peerjs'
import type { 
  CallClientConfig,
  CallClientEvents,
  ClientError,
  Result,
  SignalingState,
  LocalMedia
} from './types/index.js'
import { TypedEventEmitter } from './event-emitter.js'
import { Call } from './call.js'

export class CallClient extends TypedEventEmitter<CallClientEvents> {
  private readonly peer: Peer
  private readonly config: Required<CallClientConfig>
  private readonly activeCalls = new Set<Call>()
  private signalingState: SignalingState = 'connecting'

  private constructor(peer: Peer, config: Required<CallClientConfig>) {
    super()
    this.peer = peer
    this.config = config
    this.setupPeerListeners()
  }

  static async create(config: CallClientConfig = {}): Promise<Result<CallClient, ClientError>> {
    const fullConfig: Required<CallClientConfig> = {
      peerId: config.peerId ?? '',
      debug: config.debug ?? false,
      timeout: config.timeout ?? 30000,
      peerOptions: config.peerOptions ?? {}
    }

    try {
      const peer = fullConfig.peerId === '' 
        ? new Peer(fullConfig.peerOptions as any)
        : new Peer(fullConfig.peerId, fullConfig.peerOptions as any)
      
      // Wait for peer to open or fail
      await new Promise<void>((resolve, reject) => {
        peer.on('open', () => resolve())
        peer.on('error', reject)
        
        // Timeout after 10 seconds
        setTimeout(() => reject(new Error('Peer connection timeout')), 10000)
      })

      const client = new CallClient(peer, fullConfig)
      client.signalingState = 'connected'
      
      if (fullConfig.debug) {
        console.log('[CallClient] Created with peer ID:', client.peerId)
      }

      return { ok: true, value: client }
    } catch (error) {
      return { 
        ok: false, 
        error: { 
          type: 'signaling-error', 
          originalError: error instanceof Error ? error : new Error(String(error)) 
        } 
      }
    }
  }

  get peerId(): string {
    return this.peer.id
  }

  call(remotePeerId: string, localMedia: LocalMedia): Call {
    const call = Call.createOutgoing(remotePeerId, localMedia, this.peer, this.config)
    this.activeCalls.add(call)

    // Clean up when call ends
    call.on('state-changed', (state) => {
      if (state.type === 'ended') {
        this.activeCalls.delete(call)
      }
    })

    if (this.config.debug) {
      console.log(`[CallClient] Initiating call to ${remotePeerId}`)
    }

    return call
  }

  destroy(): void {
    if (this.config.debug) {
      console.log('[CallClient] Destroying client')
    }

    // Hang up all active calls
    for (const call of this.activeCalls) {
      call.hangup()
    }
    this.activeCalls.clear()

    // Close peer connection
    if (!this.peer.destroyed) {
      this.peer.destroy()
    }

    this.signalingState = 'destroyed'
    this.removeAllListeners()
  }

  private setupPeerListeners(): void {
    this.peer.on('call', (peerCall) => {
      if (this.config.debug) {
        console.log(`[CallClient] Incoming call from ${peerCall.peer}`)
      }

      const call = Call.createIncoming(peerCall, this.config)
      this.activeCalls.add(call)

      // Clean up when call ends
      call.on('state-changed', (state) => {
        if (state.type === 'ended') {
          this.activeCalls.delete(call)
        }
      })

      this.emit('incoming-call', call)
    })

    this.peer.on('disconnected', () => {
      if (this.config.debug) {
        console.log('[CallClient] Disconnected from signaling server')
      }
      
      this.signalingState = 'disconnected'
      this.emit('signaling-state-changed', this.signalingState)
    })

    this.peer.on('error', (error) => {
      if (this.config.debug) {
        console.error('[CallClient] Peer error:', error)
      }

      const clientError: ClientError = {
        type: 'signaling-error',
        originalError: error instanceof Error ? error : new Error(String(error))
      }

      this.emit('error', clientError)
    })

    this.peer.on('close', () => {
      if (this.config.debug) {
        console.log('[CallClient] Peer connection closed')
      }
      
      this.signalingState = 'destroyed'
      this.emit('signaling-state-changed', this.signalingState)
    })
  }
}