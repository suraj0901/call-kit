export type MessageType = 'text' | 'typing-start' | 'typing-stop' | 'file-transfer-offer'

export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'failed'

export type ChatConnectionState = 'connecting' | 'open' | 'closed' | 'error'

export interface ChatMessage {
  readonly id: string
  readonly type: MessageType
  readonly content: string
  readonly timestamp: number
  readonly status: MessageStatus
  readonly senderId: string
}

export interface ChatState {
  readonly messages: ChatMessage[]
  readonly isTyping: boolean
  readonly connectionState: ChatConnectionState
  readonly unreadCount: number
}

export interface TypingEvent {
  readonly isTyping: boolean
  readonly senderId: string
  readonly timestamp: number
}

export interface ChatEvents {
  'message-received': (message: ChatMessage) => void
  'message-sent': (message: ChatMessage) => void
  'message-status-changed': (messageId: string, status: MessageStatus) => void
  'typing-changed': (event: TypingEvent) => void
  'connection-state-changed': (state: ChatConnectionState) => void
  'error': (error: Error) => void
  [K: string]: (...args: any[]) => void
}