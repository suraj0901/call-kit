export type CallEndReason = 
  | 'completed'   // normal hangup
  | 'rejected'    // recipient declined
  | 'cancelled'   // caller cancelled before answer
  | 'timeout'     // no answer within time limit
  | 'failed'      // technical failure

export type CallState = 
  | {
      type: 'idle'
    }
  | {
      type: 'outgoing'
      remotePeerId: string
      startedAt: number
    }
  | {
      type: 'incoming'
      remotePeerId: string
      receivedAt: number
    }
  | {
      type: 'connecting'
      remotePeerId: string
    }
  | {
      type: 'connected'
      remotePeerId: string
      connectedAt: number
      remoteStream: MediaStream
    }
  | {
      type: 'ended'
      remotePeerId: string
      reason: CallEndReason
      endedAt: number
      duration?: number
    }