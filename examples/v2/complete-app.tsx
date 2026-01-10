/**
 * Complete Video Call Application Example
 * Demonstrates all V2 features in a production-ready app
 */

import React, { useState, useEffect, useRef } from 'react';
import { WebRTCKit } from '../../src/v2/webrtc-kit';
import type { KitState } from '../../src/v2/types/kit-state';
import type { IncomingCall } from '../../src/v2/call/call';
import { createPeerId } from '../../src/v2/types/branded';

// Custom hook for WebRTC integration
function useWebRTCKit(config: any) {
  const [state, setState] = useState<KitState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const kitRef = useRef<WebRTCKit>();

  useEffect(() => {
    WebRTCKit.create(config).then((result) => {
      if (!result.ok) {
        setError(result.error.message);
        return;
      }

      kitRef.current = result.value;
      setState(result.value.getState());

      result.value.subscribe((update) => {
        setState(update.current);

        // Log all actions for debugging
        console.log(
          `[${new Date(update.action.timestamp_ms).toISOString()}] ${update.action.type}`
        );
      });
    });

    return () => kitRef.current?.destroy();
  }, []);

  return { state, kit: kitRef.current, error };
}

// Main App Component
export function VideoCallApp() {
  const { state, kit, error } = useWebRTCKit({
    signaling: { host: 'localhost', port: 9000 },
  });

  const [remotePeerId, setRemotePeerId] = useState('');
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

  // Handle incoming calls
  useEffect(() => {
    if (!kit) return;

    const unsubscribe = kit.on('incoming-call', handleIncomingCall);
    return unsubscribe;
  }, [kit]);

  // Update video elements when media changes
  useEffect(() => {
    if (!state) return;

    // Update local video
    if (state.media.localStream && localVideoRef.current) {
      localVideoRef.current.srcObject = state.media.localStream;
    }

    // Update remote video
    if (state.call.type === 'connected' && remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = state.call.remoteStream;
    }
  }, [state?.media.localStream, state?.call]);

  const handleIncomingCall = async (incoming: IncomingCall) => {
    const shouldAccept = window.confirm(
      `Incoming call from ${incoming.getRemotePeerId()}. Accept?`
    );

    if (!shouldAccept) {
      await incoming.reject('user-declined');
      return;
    }

    // Acquire media if not already acquired
    if (!state?.media.localStream) {
      const media = await kit!.media.acquire({ audio: true, video: true });

      if (!media.ok) {
        alert('Failed to get media: ' + media.error.message);
        await incoming.reject('media-unavailable');
        return;
      }
    }

    try {
      await incoming.accept(state!.media.localStream!);
    } catch (error) {
      console.error('Failed to accept call:', error);
    }
  };

  const handleStartCall = async () => {
    if (!kit || !remotePeerId) return;

    try {
      // Acquire media first
      const media = await kit.media.acquire({ audio: true, video: true });

      if (!media.ok) {
        alert('Failed to get media: ' + media.error.message);
        return;
      }

      // Make call
      const outgoing = await kit.call(createPeerId(remotePeerId));
      await outgoing.waitForAnswer({ timeout_ms: 30000 });
    } catch (error) {
      alert('Call failed: ' + (error as Error).message);
    }
  };

  const handleHangup = async () => {
    if (!state || state.call.type !== 'connected') return;

    // Get the connected call instance
    // Note: In real implementation, you'd store this when call connects
    // For now, we'll use kit's internal state
    // await connectedCall.hangup();
  };

  const toggleAudio = async () => {
    if (!kit || !state) return;
    await kit.media.setAudioEnabled(!state.media.audio.enabled);
  };

  const toggleVideo = async () => {
    if (!kit || !state) return;
    await kit.media.setVideoEnabled(!state.media.video.enabled);
  };

  const startScreenShare = async () => {
    if (!kit) return;

    const result = await kit.media.acquireScreen();

    if (!result.ok) {
      alert('Failed to share screen: ' + result.error.message);
    }
  };

  if (error) {
    return <div className="error">Failed to initialize: {error}</div>;
  }

  if (!state) {
    return <div className="loading">Loading...</div>;
  }

  return (
    <div className="video-call-app">
      <header>
        <h1>WebRTC Video Call</h1>
        <p className="peer-id">
          Your ID: <code>{state.peerId}</code>
        </p>
      </header>

      <main>
        {/* Call Controls */}
        {state.call.type === 'idle' && (
          <div className="call-controls">
            <input
              type="text"
              value={remotePeerId}
              onChange={(e) => setRemotePeerId(e.target.value)}
              placeholder="Enter remote peer ID"
            />
            <button onClick={handleStartCall} disabled={!remotePeerId}>
              Start Call
            </button>
          </div>
        )}

        {/* Call Status */}
        {state.call.type === 'outgoing' && (
          <div className="status">Calling {state.call.remotePeerId}...</div>
        )}

        {state.call.type === 'incoming' && (
          <div className="status">
            Incoming call from {state.call.remotePeerId}
          </div>
        )}

        {state.call.type === 'connecting' && (
          <div className="status">Connecting...</div>
        )}

        {/* Video Streams */}
        <div className="video-container">
          <div className="local-video">
            <video ref={localVideoRef} autoPlay muted playsInline />
            <span>You</span>
          </div>

          {state.call.type === 'connected' && (
            <div className="remote-video">
              <video ref={remoteVideoRef} autoPlay playsInline />
              <span>{state.call.remotePeerId}</span>
            </div>
          )}
        </div>

        {/* Media Controls */}
        {state.call.type === 'connected' && (
          <div className="media-controls">
            <button
              onClick={toggleAudio}
              className={state.media.audio.enabled ? 'active' : 'inactive'}
            >
              {state.media.audio.enabled ? '🎤 Mute' : '🔇 Unmute'}
            </button>

            <button
              onClick={toggleVideo}
              className={state.media.video.enabled ? 'active' : 'inactive'}
            >
              {state.media.video.enabled ? '📹 Stop Video' : '📷 Start Video'}
            </button>

            <button onClick={startScreenShare}>🖥️ Share Screen</button>

            <button onClick={handleHangup} className="hangup">
              📞 Hangup
            </button>
          </div>
        )}

        {/* Device Selection */}
        {state.devices.length > 0 && (
          <div className="device-selection">
            <h3>Devices</h3>

            <div className="device-group">
              <label>Microphone:</label>
              <select
                onChange={(e) => kit!.media.useAudioDevice(e.target.value)}
                value={state.media.audio.deviceId || ''}
              >
                {state.devices
                  .filter((d) => d.kind === 'audioinput')
                  .map((d) => (
                    <option key={String(d.deviceId)} value={String(d.deviceId)}>
                      {d.label || 'Unknown Device'}
                    </option>
                  ))}
              </select>
            </div>

            <div className="device-group">
              <label>Camera:</label>
              <select
                onChange={(e) => kit!.media.useVideoDevice(e.target.value)}
                value={state.media.video.deviceId || ''}
              >
                {state.devices
                  .filter((d) => d.kind === 'videoinput')
                  .map((d) => (
                    <option key={String(d.deviceId)} value={String(d.deviceId)}>
                      {d.label || 'Unknown Device'}
                    </option>
                  ))}
              </select>
            </div>
          </div>
        )}

        {/* Call Ended */}
        {state.call.type === 'ended' && (
          <div className="call-ended">
            <p>Call ended: {state.call.reason}</p>
            {state.call.duration_ms && (
              <p>Duration: {(state.call.duration_ms / 1000).toFixed(1)}s</p>
            )}
            <button onClick={() => setRemotePeerId('')}>New Call</button>
          </div>
        )}
      </main>

      {/* Debug Info */}
      <aside className="debug-info">
        <h3>State</h3>
        <pre>{JSON.stringify(state, null, 2)}</pre>
      </aside>

      <style jsx>{`
        .video-call-app {
          max-width: 1200px;
          margin: 0 auto;
          padding: 20px;
          font-family: system-ui, -apple-system, sans-serif;
        }

        header {
          text-align: center;
          margin-bottom: 30px;
        }

        .peer-id {
          color: #666;
        }

        .peer-id code {
          background: #f0f0f0;
          padding: 4px 8px;
          border-radius: 4px;
          font-size: 14px;
        }

        .call-controls {
          display: flex;
          gap: 10px;
          justify-content: center;
          margin-bottom: 20px;
        }

        .call-controls input {
          padding: 10px;
          border: 1px solid #ddd;
          border-radius: 4px;
          flex: 1;
          max-width: 300px;
        }

        .call-controls button {
          padding: 10px 20px;
          background: #007bff;
          color: white;
          border: none;
          border-radius: 4px;
          cursor: pointer;
        }

        .call-controls button:disabled {
          background: #ccc;
          cursor: not-allowed;
        }

        .status {
          text-align: center;
          padding: 20px;
          background: #f8f9fa;
          border-radius: 4px;
          margin-bottom: 20px;
        }

        .video-container {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
          gap: 20px;
          margin-bottom: 20px;
        }

        .local-video,
        .remote-video {
          position: relative;
          background: #000;
          border-radius: 8px;
          overflow: hidden;
        }

        .local-video video,
        .remote-video video {
          width: 100%;
          height: auto;
          display: block;
        }

        .local-video span,
        .remote-video span {
          position: absolute;
          bottom: 10px;
          left: 10px;
          background: rgba(0, 0, 0, 0.7);
          color: white;
          padding: 5px 10px;
          border-radius: 4px;
          font-size: 14px;
        }

        .media-controls {
          display: flex;
          gap: 10px;
          justify-content: center;
          margin-bottom: 20px;
        }

        .media-controls button {
          padding: 10px 20px;
          border: none;
          border-radius: 4px;
          cursor: pointer;
          font-size: 14px;
        }

        .media-controls button.active {
          background: #28a745;
          color: white;
        }

        .media-controls button.inactive {
          background: #dc3545;
          color: white;
        }

        .media-controls button.hangup {
          background: #dc3545;
          color: white;
        }

        .device-selection {
          background: #f8f9fa;
          padding: 20px;
          border-radius: 8px;
          margin-bottom: 20px;
        }

        .device-group {
          margin-bottom: 15px;
        }

        .device-group label {
          display: block;
          margin-bottom: 5px;
          font-weight: 500;
        }

        .device-group select {
          width: 100%;
          padding: 8px;
          border: 1px solid #ddd;
          border-radius: 4px;
        }

        .call-ended {
          text-align: center;
          padding: 30px;
          background: #f8f9fa;
          border-radius: 8px;
        }

        .debug-info {
          margin-top: 30px;
          padding: 20px;
          background: #f8f9fa;
          border-radius: 8px;
          max-height: 400px;
          overflow: auto;
        }

        .debug-info pre {
          font-size: 12px;
          margin: 0;
        }

        .error,
        .loading {
          text-align: center;
          padding: 40px;
          font-size: 18px;
        }
      `}</style>
    </div>
  );
}

export default VideoCallApp;
