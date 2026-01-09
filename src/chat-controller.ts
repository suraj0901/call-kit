import type {
  ChatMessage,
  ChatState,
  ChatEvents,
  MessageType,
  MessageStatus,
  ChatConnectionState,
  TypingEvent
} from './types/index.js'
import { TypedEventEmitter } from './event-emitter.js'
import { Logger } from './logger.js'

export class ChatController extends TypedEventEmitter<ChatEvents> {
  private state: ChatState = {
    messages: [],
    isTyping: false,
    connectionState: 'connecting',
    unreadCount: 0
  }
  
  private dataChannel: RTCDataChannel | null = null
  private readonly logger: Logger
  private typingTimeout: NodeJS.Timeout | null = null
  private readonly TYPING_TIMEOUT = 3000 // 3 seconds

  constructor(
    private readonly peerId: string,
    debug = false
  ) {
    super()
    this.logger = new Logger(`ChatController-${peerId}`, debug)
  }

  static createFromConnection(
    connection: RTCPeerConnection,
    peerId: string,
    debug = false
  ): ChatController {
    const controller = new ChatController(peerId, debug)
    controller.setupDataChannel(connection)
    return controller
  }

  static createForOutgoing(
    connection: RTCPeerConnection,
    peerId: string,
    debug = false
  ): ChatController {
    const controller = new ChatController(peerId, debug)
    controller.createDataChannel(connection)
    return controller
  }

  getState(): ChatState {
    return this.state
  }

  sendMessage(content: string): void {
    if (!this.dataChannel || this.dataChannel.readyState !== 'open') {
      this.logger.error('Cannot send message: data channel not open')
      return
    }

    const message: ChatMessage = {
      id: this.generateMessageId(),
      type: 'text',
      content,
      timestamp: Date.now(),
      status: 'sending',
      senderId: 'local'
    }

    this.addMessage(message)

    try {
      this.dataChannel.send(JSON.stringify({
        type: 'message',
        data: message
      }))

      this.updateMessageStatus(message.id, 'sent')
      this.emit('message-sent', { ...message, status: 'sent' })
    } catch (error) {
      this.logger.error('Failed to send message', error)
      this.updateMessageStatus(message.id, 'failed')
    }
  }

  startTyping(): void {
    if (!this.dataChannel || this.dataChannel.readyState !== 'open') {
      return
    }

    if (!this.state.isTyping) {
      this.setState({ ...this.state, isTyping: true })
      
      try {
        this.dataChannel.send(JSON.stringify({
          type: 'typing',
          data: { isTyping: true, timestamp: Date.now() }
        }))
      } catch (error) {
        this.logger.error('Failed to send typing indicator', error)
      }
    }

    // Reset typing timeout
    if (this.typingTimeout) {
      clearTimeout(this.typingTimeout)
    }

    this.typingTimeout = setTimeout(() => {
      this.stopTyping()
    }, this.TYPING_TIMEOUT)
  }

  stopTyping(): void {
    if (!this.dataChannel || this.dataChannel.readyState !== 'open') {
      return
    }

    if (this.state.isTyping) {
      this.setState({ ...this.state, isTyping: false })
      
      try {
        this.dataChannel.send(JSON.stringify({
          type: 'typing',
          data: { isTyping: false, timestamp: Date.now() }
        }))
      } catch (error) {
        this.logger.error('Failed to send typing indicator', error)
      }
    }

    if (this.typingTimeout) {
      clearTimeout(this.typingTimeout)
      this.typingTimeout = null
    }
  }

  markAsRead(): void {
    this.setState({ ...this.state, unreadCount: 0 })
  }

  destroy(): void {
    if (this.typingTimeout) {
      clearTimeout(this.typingTimeout)
      this.typingTimeout = null
    }

    if (this.dataChannel) {
      this.dataChannel.close()
      this.dataChannel = null
    }

    this.removeAllListeners()
  }

  private createDataChannel(connection: RTCPeerConnection): void {
    try {
      this.dataChannel = connection.createDataChannel('chat', {
        ordered: true
      })

      this.setupDataChannelListeners()
      this.logger.log('Created data channel for chat')
    } catch (error) {
      this.logger.error('Failed to create data channel', error)
      this.setConnectionState('error')
    }
  }

  private setupDataChannel(connection: RTCPeerConnection): void {
    connection.ondatachannel = (event) => {
      this.dataChannel = event.channel
      this.setupDataChannelListeners()
      this.logger.log('Received data channel for chat')
    }
  }

  private setupDataChannelListeners(): void {
    if (!this.dataChannel) return

    this.dataChannel.onopen = () => {
      this.logger.log('Data channel opened')
      this.setConnectionState('open')
    }

    this.dataChannel.onclose = () => {
      this.logger.log('Data channel closed')
      this.setConnectionState('closed')
    }

    this.dataChannel.onerror = (error) => {
      this.logger.error('Data channel error', error)
      this.setConnectionState('error')
      this.emit('error', new Error('Data channel error'))
    }

    this.dataChannel.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        this.handleIncomingData(data)
      } catch (error) {
        this.logger.error('Failed to parse incoming message', error)
      }
    }
  }

  private handleIncomingData(data: any): void {
    switch (data.type) {
      case 'message':
        this.handleIncomingMessage(data.data)
        break
      case 'typing':
        this.handleTypingEvent(data.data)
        break
      default:
        this.logger.warn('Unknown message type:', data.type)
    }
  }

  private handleIncomingMessage(messageData: any): void {
    const message: ChatMessage = {
      ...messageData,
      senderId: this.peerId,
      status: 'delivered'
    }

    this.addMessage(message)
    this.incrementUnreadCount()
    this.emit('message-received', message)
  }

  private handleTypingEvent(typingData: any): void {
    const event: TypingEvent = {
      isTyping: typingData.isTyping,
      senderId: this.peerId,
      timestamp: typingData.timestamp
    }

    this.emit('typing-changed', event)
  }

  private addMessage(message: ChatMessage): void {
    this.setState({
      ...this.state,
      messages: [...this.state.messages, message]
    })
  }

  private updateMessageStatus(messageId: string, status: MessageStatus): void {
    const updatedMessages = this.state.messages.map(msg =>
      msg.id === messageId ? { ...msg, status } : msg
    )

    this.setState({
      ...this.state,
      messages: updatedMessages
    })

    this.emit('message-status-changed', messageId, status)
  }

  private incrementUnreadCount(): void {
    this.setState({
      ...this.state,
      unreadCount: this.state.unreadCount + 1
    })
  }

  private setConnectionState(state: ChatConnectionState): void {
    this.setState({
      ...this.state,
      connectionState: state
    })

    this.emit('connection-state-changed', state)
  }

  private setState(newState: ChatState): void {
    this.state = newState
  }

  private generateMessageId(): string {
    return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }
}