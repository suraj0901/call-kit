# Manual Testing Checklist

This checklist should be performed with real browsers and devices to ensure the library works correctly in real-world scenarios.

## Browser Compatibility

### Desktop Browsers
- [ ] **Chrome ↔ Chrome** - Same browser, different tabs/windows
- [ ] **Chrome ↔ Firefox** - Cross-browser compatibility
- [ ] **Chrome ↔ Safari** - Webkit compatibility
- [ ] **Firefox ↔ Firefox** - Firefox-specific behavior
- [ ] **Firefox ↔ Safari** - Cross-browser edge cases

### Mobile Browsers (if supported)
- [ ] **Chrome Mobile ↔ Chrome Desktop**
- [ ] **Safari Mobile ↔ Safari Desktop**
- [ ] **Firefox Mobile ↔ Firefox Desktop**

## Core Functionality

### CallClient Initialization
- [ ] **Initialize with default config** - Should connect successfully
- [ ] **Initialize with custom peer ID** - Should use provided ID
- [ ] **Initialize with debug enabled** - Should show console logs
- [ ] **Initialize twice with same peer ID** - Should handle error gracefully
- [ ] **Initialize with invalid config** - Should handle error gracefully

### MediaController
- [ ] **Acquire audio only** - Should get audio stream
- [ ] **Acquire video only** - Should get video stream  
- [ ] **Acquire audio + video** - Should get both tracks
- [ ] **Permission denied flow** - Should handle gracefully
- [ ] **No devices available** - Should handle gracefully
- [ ] **Device switching mid-stream** - Should update tracks correctly
- [ ] **Mute/unmute audio** - Should disable/enable track
- [ ] **Enable/disable video** - Should disable/enable track
- [ ] **Release media** - Should stop all tracks

### Outgoing Calls
- [ ] **Call unavailable peer** - Should timeout or fail gracefully
- [ ] **Call available peer** - Should transition through states correctly
- [ ] **Cancel before answer** - Should end with 'cancelled' reason
- [ ] **Peer rejects call** - Should end with 'rejected' reason
- [ ] **Peer accepts call** - Should transition to 'connected'
- [ ] **Timeout after 30s** - Should end with 'timeout' reason

### Incoming Calls
- [ ] **Receive call notification** - Should emit 'incoming-call'
- [ ] **Accept incoming call** - Should transition to 'connected'
- [ ] **Reject incoming call** - Should end with 'rejected' reason
- [ ] **Multiple incoming calls** - Should handle each independently

### Connected Calls
- [ ] **Audio flows both ways** - Can hear remote audio
- [ ] **Video flows both ways** - Can see remote video
- [ ] **Mute local audio** - Remote doesn't hear audio
- [ ] **Disable local video** - Remote doesn't see video
- [ ] **Remote mutes audio** - Local doesn't hear audio
- [ ] **Remote disables video** - Local doesn't see video
- [ ] **Hangup call** - Should end with 'completed' reason
- [ ] **Remote hangs up** - Should end with 'completed' reason

## Error Scenarios

### Media Errors
- [ ] **Camera permission denied** - Should get permission-denied error
- [ ] **Microphone permission denied** - Should get permission-denied error
- [ ] **Camera in use by other app** - Should get device-not-found error
- [ ] **Microphone in use by other app** - Should get device-not-found error
- [ ] **Invalid device constraints** - Should get media-error

### Connection Errors
- [ ] **Network disconnection** - Should detect and handle appropriately
- [ ] **Signaling server down** - Should get signaling-error
- [ ] **ICE negotiation failure** - Should get connection-failed error
- [ ] **Firewall blocking WebRTC** - Should timeout or fail gracefully

### Device Changes
- [ ] **Camera unplugged mid-call** - Should emit device-changed event
- [ ] **Microphone unplugged mid-call** - Should emit device-changed event
- [ ] **Camera plugged in** - Should emit device-changed event
- [ ] **Multiple cameras available** - Should list all in getDevices()

## Edge Cases

### Browser Behavior
- [ ] **Tab backgrounded during call** - Call should continue
- [ ] **Browser window minimized** - Call should continue
- [ ] **Browser goes to sleep** - Should handle gracefully
- [ ] **Page refresh during call** - Should clean up resources
- [ ] **Page unload during call** - Should clean up resources

### Rapid Actions
- [ ] **Call then immediate cancel** - Should cancel cleanly
- [ ] **Accept then immediate hangup** - Should hangup cleanly
- [ ] **Multiple rapid mute/unmute** - Should handle correctly
- [ ] **Multiple rapid device switches** - Should handle correctly

### Resource Management
- [ ] **Multiple sequential calls** - Previous call should be cleaned up
- [ ] **Call while another call active** - Should handle appropriately
- [ ] **CallClient.destroy() with active call** - Should cleanup everything
- [ ] **MediaController.release() during call** - Should handle gracefully

## Performance

### Memory Usage
- [ ] **Long running call (1+ hours)** - Memory shouldn't grow unbounded
- [ ] **Multiple call cycles** - Memory should be freed between calls
- [ ] **Resource cleanup verification** - No media tracks left running

### Latency
- [ ] **Local network call** - Should have low latency
- [ ] **Internet call** - Should have reasonable latency
- [ ] **Call setup time** - Should connect within 5-10 seconds

## Debug Features

### Console Output
- [ ] **Debug mode enabled** - Should log state transitions
- [ ] **Debug mode disabled** - Should not spam console
- [ ] **Error logging** - Should provide useful error messages
- [ ] **Event logging** - Should log important events

### State Inspection
- [ ] **Call.getState()** - Should always return current state
- [ ] **State change events** - Should fire for every transition
- [ ] **Error events** - Should include useful error information

## Notes

- Test on different network conditions (fast, slow, unstable)
- Test with different camera/microphone setups
- Test error recovery scenarios
- Verify cleanup in all failure cases
- Check browser developer tools for errors
- Monitor network tab for WebRTC traffic