/**
 * React example demonstrating V2 integration
 */

import React, { useState, useEffect, useRef } from 'react';
import { WebRTCKit } from '../../src/v2/webrtc-kit';
import type { KitState } from '../../src/v2/types/kit-state';
import type { IncomingCall } from '../../src/v2/call/call';
import { createPeerId } from '../../src/v2/types/branded';

function useWebRTCKit(config: any) {
  const [state, setState] = useState<KitState | null>(null);
  const kitRef = useRef<WebRTCKit>();

  useEffect(() => {
    WebRTCKit.create(config).then((result) => {
      if (!result.ok) {
        console.error('Failed to create kit:', result.error);
        return;
      }

      kitRef.current = result.value;
      setState(result.value.getState());

      result.value.subscribe((update) => {
        setState(update.current);
      });
    });

    return () => kitRef.current?.destroy();
  }, []);

  return { state, kit: kitRef.current };
}

export function CallApp() {
  const { state, kit } = useWebRTCKit({ signaling: { host: 'localhost' } });
  const [remotePeerId, setRemotePeerId] = useState('');

  const handleCall = async () => {
    if (!kit || !remotePeerId) return;

    const media = await kit.media.acquire({ audio: true, video: true });

    if (!media.ok) {
      alert('Failed to get media: ' + media.error.message);
      return;
    }

    const outgoing = await kit.call(createPeerId(remotePeerId));
    const connected = await outgoing.waitForAnswer({ timeout_ms: 30000 });

    console.log('Call connected!');
  };

  const handleIncomingCall = (incoming: IncomingCall) => {
    const shouldAccept = confirm(
      `Incoming call from ${incoming.getRemotePeerId()}. Accept?`
    );

    if (shouldAccept) {
      kit!.media.acquire({ audio: true, video: true }).then((media) => {
        if (media.ok) {
          incoming.accept(media.value);
        } else {
          incoming.reject('media-unavailable');
        }
      });
    } else {
      incoming.reject('user-declined');
    }
  };

  useEffect(() => {
    if (kit) {
      kit.on('incoming-call', handleIncomingCall);
    }
  }, [kit]);

  if (!state) return <div>Loading...</div>;

  return (
    <div>
      <h1>WebRTC Call</h1>
      <p>Your ID: {state.peerId}</p>

      {state.call.type === 'idle' && (
        <div>
          <input
            value={remotePeerId}
            onChange={(e) => setRemotePeerId(e.target.value)}
            placeholder="Remote Peer ID"
          />
          <button onClick={handleCall}>Call</button>
        </div>
      )}

      {state.call.type === 'outgoing' && <div>Calling...</div>}

      {state.call.type === 'incoming' && (
        <div>Incoming call from {state.call.remotePeerId}</div>
      )}

      {state.call.type === 'connected' && (
        <div>
          <h2>Connected to {state.call.remotePeerId}</h2>

          <div>
            <button
              onClick={() =>
                kit!.media.setAudioEnabled(!state.media.audio.enabled)
              }
            >
              {state.media.audio.enabled ? 'Mute' : 'Unmute'}
            </button>

            <button
              onClick={() =>
                kit!.media.setVideoEnabled(!state.media.video.enabled)
              }
            >
              {state.media.video.enabled ? 'Stop Video' : 'Start Video'}
            </button>
          </div>

          <div>
            <h3>Devices</h3>
            <select
              onChange={(e) => kit!.media.useAudioDevice(e.target.value)}
              value={state.media.audio.deviceId ?? ''}
            >
              {state.devices
                .filter((d) => d.kind === 'audioinput')
                .map((d) => (
                  <option key={String(d.deviceId)} value={String(d.deviceId)}>
                    {d.label}
                  </option>
                ))}
            </select>
          </div>
        </div>
      )}

      {state.call.type === 'ended' && (
        <div>
          Call ended: {state.call.reason}
          {state.call.duration_ms && ` (${state.call.duration_ms}ms)`}
        </div>
      )}
    </div>
  );
}
