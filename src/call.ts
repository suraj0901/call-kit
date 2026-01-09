import type Peer from 'peerjs'
import type { MediaConnection } from 'peerjs'
import type {
  CallState,
  CallEvents,
  LocalMedia,
  CallClientConfig,
  CallError,
  CallEndReason
} from './types/index.js'
import { TypedEventEmitter } from './event-emitter.js'
import { ChatController } from './chat-controller.js'

export class Call extends TypedEventEmitter<CallEvents> {
  private state: CallState = { type: 'idle' }
  private connection: MediaConnection | null = null
  private timeoutId: NodeJS.Timeout | null = null
  private readonly config: Required<CallClientConfig>
  private chatController: ChatController | null = null

  private constructor(
    public readonly remotePeerId: string,
    config: Required<CallClientConfig>
  ) {
    super()
    this.config = config
  }

  static createOutgoing(
    remotePeerId: string, 
    localMedia: LocalMedia, 
    peer: Peer,
    config: Required<CallClientConfig>
  ): Call {
    const call = new Call(remotePeerId, config)
    call.initiateOutgoingCall(localMedia, peer)
    return call
  }

  static createIncoming(
    connection: MediaConnection,
    config: Required<CallClientConfig>
  ): Call {
    const call = new Call(connection.peer, config)
    call.handleIncomingCall(connection)
    return call
  }

  getState(): CallState {
    return this.state
  }

  accept(localMedia: LocalMedia): void {
    if (this.state.type !== 'incoming') {
      throw new Error(`Cannot accept call in state: ${this.state.type}`)
    }

    if (this.config.debug) {
      console.log(`[Call] Accepting call from ${this.remotePeerId}`)
    }

    this.connection!.answer(localMedia.stream)
    this.setState({ type: 'connecting', remotePeerId: this.remotePeerId })
    this.setupConnectionListeners()
  }

  reject(): void {
    if (this.state.type !== 'incoming') {
      throw new Error(`Cannot reject call in state: ${this.state.type}`)
    }

    if (this.config.debug) {
      console.log(`[Call] Rejecting call from ${this.remotePeerId}`)
    }

    this.connection?.close()
    this.endCall('rejected')
  }

  cancel(): void {
    if (this.state.type !== 'outgoing') {
      throw new Error(`Cannot cancel call in state: ${this.state.type}`)
    }

    if (this.config.debug) {
      console.log(`[Call] Cancelling call to ${this.remotePeerId}`)
    }

    this.connection?.close()
    this.endCall('cancelled')
  }

  hangup(): void {
    if (this.state.type !== 'connecting' && this.state.type !== 'connected') {
      throw new Error(`Cannot hangup call in state: ${this.state.type}`)
    }

    if (this.config.debug) {
      console.log(`[Call] Hanging up call with ${this.remotePeerId}`)
    }

    this.connection?.close()
    this.endCall('completed')
  }

  muteAudio(): void {
    if (this.state.type !== 'connected') {
      throw new Error(`Cannot mute audio in state: ${this.state.type}`)
    }

    const localStream = this.connection?.localStream
    if (localStream) {
      const audioTrack = localStream.getAudioTracks()[0]
      if (audioTrack) {
        audioTrack.enabled = false
      }
    }
  }

  unmuteAudio(): void {
    if (this.state.type !== 'connected') {
      throw new Error(`Cannot unmute audio in state: ${this.state.type}`)
    }

    const localStream = this.connection?.localStream
    if (localStream) {
      const audioTrack = localStream.getAudioTracks()[0]
      if (audioTrack) {
        audioTrack.enabled = true
      }
    }
  }

  enableVideo(): void {
    if (this.state.type !== 'connected') {
      throw new Error(`Cannot enable video in state: ${this.state.type}`)
    }

    const localStream = this.connection?.localStream
    if (localStream) {
      const videoTrack = localStream.getVideoTracks()[0]
      if (videoTrack) {
        videoTrack.enabled = true
      }
    }
  }

  disableVideo(): void {
    if (this.state.type !== 'connected') {
      throw new Error(`Cannot disable video in state: ${this.state.type}`)
    }

    const localStream = this.connection?.localStream
    if (localStream) {
      const videoTrack = localStream.getVideoTracks()[0]
      if (videoTrack) {
        videoTrack.enabled = false
      }
    }
  }

  startScreenShare(newMedia: LocalMedia): void {
    if (this.state.type !== 'connected') {
      throw new Error(`Cannot start screen share in state: ${this.state.type}`)
    }

    if (!this.connection) {
      throw new Error('No active connection')
    }

    // Replace the video track with screen share
    const newVideoTrack = newMedia.stream.getVideoTracks()[0]
    if (newVideoTrack) {
      const sender = this.connection.peerConnection.getSenders().find(s => 
        s.track && s.track.kind === 'video'
      )
      
      if (sender) {
        sender.replaceTrack(newVideoTrack).then(() => {
          this.emit('screen-share-started', newVideoTrack)
          
          // Listen for screen share end
          newVideoTrack.onended = () => {
            this.emit('screen-share-stopped')
          }
        }).catch(error => {
          this.emitError({
            type: 'media-error',
            trackKind: 'video',
            reason: `Failed to start screen share: ${error.message}`
          })
        })
      }
    }
  }

  stopScreenShare(cameraMedia: LocalMedia): void {
    if (this.state.type !== 'connected') {
      throw new Error(`Cannot stop screen share in state: ${this.state.type}`)
    }

    if (!this.connection) {
      throw new Error('No active connection')
    }

    // Replace screen share with camera
    const cameraVideoTrack = cameraMedia.stream.getVideoTracks()[0]
    if (cameraVideoTrack) {
      const sender = this.connection.peerConnection.getSenders().find(s => 
        s.track && s.track.kind === 'video'
      )
      
      if (sender) {
        sender.replaceTrack(cameraVideoTrack).then(() => {
          this.emit('screen-share-stopped')
        }).catch(error => {
          this.emitError({
            type: 'media-error',
            trackKind: 'video',
            reason: `Failed to stop screen share: ${error.message}`
          })
        })
      }
    }
  }

  getChatController(): ChatController | null {
    return this.chatController
  }

  enableChat(): ChatController | null {
    if (this.state.type !== 'connected' && this.state.type !== 'connecting') {
      throw new Error(`Cannot enable chat in state: ${this.state.type}`)
    }

    if (this.chatController) {
      return this.chatController
    }

    if (!this.connection) {
      throw new Error('No active connection')
    }

    // Get the underlying peer connection for data channels
    const peerConnection = (this.connection as any).peerConnection as RTCPeerConnection
    
    if (peerConnection) {
      this.chatController = ChatController.createFromConnection(
        peerConnection,
        this.remotePeerId,
        this.config.debug
      )

      if (this.config.debug) {
        console.log(`[Call] Chat enabled for call with ${this.remotePeerId}`)
      }
    }

    return this.chatController
  }

  private initiateOutgoingCall(localMedia: LocalMedia, peer: Peer): void {
    const startedAt = Date.now()
    this.setState({ type: 'outgoing', remotePeerId: this.remotePeerId, startedAt })

    try {
      this.connection = peer.call(this.remotePeerId, localMedia.stream)
      this.setupConnectionListeners()
      this.startTimeout()

      if (this.config.debug) {
        console.log(`[Call] Outgoing call initiated to ${this.remotePeerId}`)
      }
    } catch (error) {
      this.emitError({
        type: 'peer-unavailable',
        remotePeerId: this.remotePeerId
      })
      this.endCall('failed')
    }
  }

  private handleIncomingCall(connection: MediaConnection): void {
    this.connection = connection
    const receivedAt = Date.now()
    this.setState({ type: 'incoming', remotePeerId: this.remotePeerId, receivedAt })

    if (this.config.debug) {
      console.log(`[Call] Incoming call from ${this.remotePeerId}`)
    }
  }

  private setupConnectionListeners(): void {
    if (!this.connection) return

    this.connection.on('stream', (remoteStream) => {
      if (this.config.debug) {
        console.log(`[Call] Remote stream received from ${this.remotePeerId}`)
      }

      const connectedAt = Date.now()
      this.setState({ 
        type: 'connected', 
        remotePeerId: this.remotePeerId, 
        connectedAt,
        remoteStream 
      })

      this.clearTimeout()

      // Emit track events
      remoteStream.getTracks().forEach(track => {
        this.emit('remote-track-added', track)
        
        // Check if this is a screen share track
        if (track.kind === 'video') {
          const settings = track.getSettings()
          if (settings.displaySurface) {
            this.emit('remote-screen-share-started', track)
          }
        }
        
        track.onended = () => {
          this.emit('remote-track-removed', track)
          
          // Emit screen share stopped if it was a screen share track
          if (track.kind === 'video') {
            const settings = track.getSettings()
            if (settings.displaySurface) {
              this.emit('remote-screen-share-stopped')
            }
          }
        }
      })
    })

    this.connection.on('close', () => {
      if (this.config.debug) {
        console.log(`[Call] Connection closed with ${this.remotePeerId}`)
      }

      if (this.state.type !== 'ended') {
        this.endCall('completed')
      }
    })

    this.connection.on('error', (error) => {
      if (this.config.debug) {
        console.error(`[Call] Connection error with ${this.remotePeerId}:`, error)
      }

      this.emitError({
        type: 'connection-failed',
        iceState: 'failed',
        reason: error.message
      })
      this.endCall('failed')
    })

    // Handle ICE connection state changes
    const peerConnection = (this.connection as any).peerConnection as RTCPeerConnection
    if (peerConnection) {
      peerConnection.oniceconnectionstatechange = () => {
        const state = peerConnection.iceConnectionState
        
        if (this.config.debug) {
          console.log(`[Call] ICE state changed to ${state}`)
        }

        if (state === 'failed' || state === 'disconnected') {
          this.emitError({
            type: 'connection-failed',
            iceState: state as any,
            reason: `ICE connection ${state}`
          })
          this.endCall('failed')
        }
      }
    }
  }

  private startTimeout(): void {
    this.clearTimeout()
    this.timeoutId = setTimeout(() => {
      if (this.state.type === 'outgoing') {
        if (this.config.debug) {
          console.log(`[Call] Call to ${this.remotePeerId} timed out`)
        }

        this.emitError({
          type: 'timeout',
          remotePeerId: this.remotePeerId,
          timeoutMs: this.config.timeout
        })
        this.endCall('timeout')
      }
    }, this.config.timeout)
  }

  private clearTimeout(): void {
    if (this.timeoutId) {
      clearTimeout(this.timeoutId)
      this.timeoutId = null
    }
  }

  private endCall(reason: CallEndReason): void {
    this.clearTimeout()

    const endedAt = Date.now()
    let duration: number | undefined

    if (this.state.type === 'connected') {
      duration = endedAt - this.state.connectedAt
    }

    this.setState({
      type: 'ended',
      remotePeerId: this.remotePeerId,
      reason,
      endedAt,
      ...(duration !== undefined && { duration })
    } as CallState)

    // Clean up connection
    if (this.connection && this.connection.open) {
      this.connection.close()
    }

    // Clean up chat controller
    if (this.chatController) {
      this.chatController.destroy()
      this.chatController = null
    }

    if (this.config.debug) {
      console.log(`[Call] Call ended with reason: ${reason}, duration: ${duration}ms`)
    }
  }

  private setState(newState: CallState): void {
    this.state = newState
    this.emit('state-changed', newState)
  }

  private emitError(error: CallError): void {
    this.emit('error', error)
  }
}