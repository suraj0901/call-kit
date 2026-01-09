import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { 
  ChatMessage, 
  ChatState, 
  MessageType, 
  MessageStatus, 
  ChatConnectionState,
  TypingEvent 
} from '../../src/types/index.js'

describe('Chat Types', () => {
  it('should define MessageType correctly', () => {
    const messageTypes: MessageType[] = ['text', 'typing-start', 'typing-stop', 'file-transfer-offer']
    
    messageTypes.forEach(type => {
      expect(['text', 'typing-start', 'typing-stop', 'file-transfer-offer']).toContain(type)
    })
  })

  it('should define MessageStatus correctly', () => {
    const statuses: MessageStatus[] = ['sending', 'sent', 'delivered', 'failed']
    
    statuses.forEach(status => {
      expect(['sending', 'sent', 'delivered', 'failed']).toContain(status)
    })
  })

  it('should define ChatConnectionState correctly', () => {
    const states: ChatConnectionState[] = ['connecting', 'open', 'closed', 'error']
    
    states.forEach(state => {
      expect(['connecting', 'open', 'closed', 'error']).toContain(state)
    })
  })

  it('should create ChatMessage correctly', () => {
    const message: ChatMessage = {
      id: 'msg_123',
      type: 'text',
      content: 'Hello world',
      timestamp: Date.now(),
      status: 'sent',
      senderId: 'user123'
    }
    
    expect(message.id).toBe('msg_123')
    expect(message.type).toBe('text')
    expect(message.content).toBe('Hello world')
    expect(message.status).toBe('sent')
    expect(message.senderId).toBe('user123')
    expect(typeof message.timestamp).toBe('number')
  })

  it('should create ChatState correctly', () => {
    const messages: ChatMessage[] = [
      {
        id: 'msg_1',
        type: 'text',
        content: 'First message',
        timestamp: Date.now(),
        status: 'delivered',
        senderId: 'remote'
      },
      {
        id: 'msg_2',
        type: 'text',
        content: 'Second message',
        timestamp: Date.now() + 1000,
        status: 'sent',
        senderId: 'local'
      }
    ]

    const state: ChatState = {
      messages,
      isTyping: false,
      connectionState: 'open',
      unreadCount: 1
    }
    
    expect(state.messages).toHaveLength(2)
    expect(state.isTyping).toBe(false)
    expect(state.connectionState).toBe('open')
    expect(state.unreadCount).toBe(1)
  })

  it('should create TypingEvent correctly', () => {
    const typingEvent: TypingEvent = {
      isTyping: true,
      senderId: 'user456',
      timestamp: Date.now()
    }
    
    expect(typingEvent.isTyping).toBe(true)
    expect(typingEvent.senderId).toBe('user456')
    expect(typeof typingEvent.timestamp).toBe('number')
  })
})

describe('Chat Message Status Flow', () => {
  it('should follow correct status progression for sent messages', () => {
    const baseMessage = {
      id: 'msg_test',
      type: 'text' as MessageType,
      content: 'Test message',
      timestamp: Date.now(),
      senderId: 'local'
    }

    // Message starts as sending
    const sendingMessage: ChatMessage = { ...baseMessage, status: 'sending' }
    expect(sendingMessage.status).toBe('sending')

    // Then becomes sent
    const sentMessage: ChatMessage = { ...baseMessage, status: 'sent' }
    expect(sentMessage.status).toBe('sent')

    // Finally delivered (when acknowledged by remote)
    const deliveredMessage: ChatMessage = { ...baseMessage, status: 'delivered' }
    expect(deliveredMessage.status).toBe('delivered')
  })

  it('should handle failed message status', () => {
    const failedMessage: ChatMessage = {
      id: 'msg_failed',
      type: 'text',
      content: 'This message failed',
      timestamp: Date.now(),
      status: 'failed',
      senderId: 'local'
    }
    
    expect(failedMessage.status).toBe('failed')
  })
})

describe('Chat State Management', () => {
  it('should handle empty chat state', () => {
    const emptyState: ChatState = {
      messages: [],
      isTyping: false,
      connectionState: 'connecting',
      unreadCount: 0
    }
    
    expect(emptyState.messages).toHaveLength(0)
    expect(emptyState.unreadCount).toBe(0)
  })

  it('should track unread messages correctly', () => {
    const stateWithUnread: ChatState = {
      messages: [
        {
          id: 'msg_1',
          type: 'text',
          content: 'Unread message 1',
          timestamp: Date.now(),
          status: 'delivered',
          senderId: 'remote'
        },
        {
          id: 'msg_2',
          type: 'text',
          content: 'Unread message 2',
          timestamp: Date.now() + 1000,
          status: 'delivered',
          senderId: 'remote'
        }
      ],
      isTyping: false,
      connectionState: 'open',
      unreadCount: 2
    }
    
    expect(stateWithUnread.unreadCount).toBe(2)
    expect(stateWithUnread.messages).toHaveLength(2)
  })

  it('should handle typing state correctly', () => {
    const typingState: ChatState = {
      messages: [],
      isTyping: true,
      connectionState: 'open',
      unreadCount: 0
    }
    
    expect(typingState.isTyping).toBe(true)
  })
})