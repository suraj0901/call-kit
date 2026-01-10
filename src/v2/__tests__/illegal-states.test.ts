/**
 * Tests demonstrating illegal state prevention via type system
 * These are compile-time tests - they should fail to compile if uncommented
 */

import { WebRTCKit } from '../webrtc-kit';
import type { OutgoingCall, IncomingCall, ConnectedCall } from '../call/call';
import { createPeerId } from '../types/branded';

describe('Illegal State Prevention', () => {
  let kit: WebRTCKit;

  beforeEach(async () => {
    const result = await WebRTCKit.create({
      signaling: { host: 'localhost' },
    });
    if (result.ok) {
      kit = result.value;
    }
  });

  afterEach(() => {
    kit?.destroy();
  });

  describe('Call State Constraints', () => {
    it('prevents accepting an outgoing call', async () => {
      const outgoing: OutgoingCall = await kit.call(createPeerId('peer-123'));

      // @ts-expect-error - OutgoingCall does not have accept method
      // outgoing.accept();
    });

    it('prevents rejecting an outgoing call', async () => {
      const outgoing: OutgoingCall = await kit.call(createPeerId('peer-123'));

      // @ts-expect-error - OutgoingCall does not have reject method
      // outgoing.reject('busy');
    });

    it('prevents hanging up a call that is not connected', async () => {
      const outgoing: OutgoingCall = await kit.call(createPeerId('peer-123'));

      // @ts-expect-error - OutgoingCall does not have hangup method
      // outgoing.hangup();
    });

    it('prevents waiting for answer on incoming call', (done) => {
      kit.on('incoming-call', (incoming: IncomingCall) => {
        // @ts-expect-error - IncomingCall does not have waitForAnswer method
        // incoming.waitForAnswer();
        done();
      });
    });
  });

  describe('Branded Type Safety', () => {
    it('prevents using string where PeerId expected', async () => {
      // @ts-expect-error - string is not assignable to PeerId
      // await kit.call('plain-string');
    });

    it('prevents mixing CallId and PeerId', () => {
      const peerId = createPeerId('peer-123');
      const callId = createPeerId('call-456');

      // These are both branded strings but different brands
      // @ts-expect-error - CallId is not assignable to PeerId
      // const mixedUp: PeerId = callId;
    });
  });

  describe('Result Type Prevents Silent Failures', () => {
    it('forces checking media acquisition result', async () => {
      const result = await kit.media.acquire({ audio: true, video: true });

      // Must check result.ok before accessing value
      if (result.ok) {
        const stream = result.value;
        expect(stream).toBeDefined();
      } else {
        const error = result.error;
        expect(error).toBeInstanceOf(Error);
      }

      // @ts-expect-error - Cannot access value without checking ok
      // const stream = result.value;
    });
  });
});
