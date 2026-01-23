import Peer from "peerjs";
import { err, ok, Result } from "neverthrow"

interface EventBus {
    emit: (event: string, ...args: any[]) => void;
    on: (event: string, handler: (...args: any[]) => void) => void;
}

interface StorageManager<T> {
    get: () => T;
    set: (value: T) => void;
    delete: () => void;
}

interface Logger {
    debug: (message: string, ...args: any[]) => void;
    info: (message: string, ...args: any[]) => void;
    warn: (message: string, ...args: any[]) => void;
    error: (message: string, ...args: any[]) => void;
}

enum CALL_EVENTS {
    CONNECTED,
    DISCONNECTED,
    ERROR,
    STATE_CHANGED,
}

enum MEDIA_EVENTS {
    TRACK_ADDED,
    TRACK_REMOVED,
    SCREEN_SHARE_STARTED,
    SCREEN_SHARE_STOPPED,
    ERROR,
}

export interface MediaConstraints {
    audio: boolean | MediaTrackConstraints
    video: boolean | MediaTrackConstraints
}


export type RTC_EVENTS = CALL_EVENTS | MEDIA_EVENTS;

export class MediaDevice {
    async getConnectedDevices(): Promise<Result<MediaDeviceInfo[], unknown>> {
        try {
            const devices = await navigator.mediaDevices.enumerateDevices()
            return ok(devices);
        } catch (error) {
            return err(error)
        }
    }

    async getAudioInputDevice() {
        return (await this.getConnectedDevices()).map(this.filterAudioInputDevices)
    }

    async getVideoDevice() {
        return (await this.getConnectedDevices()).map(this.filterVideoInputDevices)
    }

    async getAudioOutputDevice() {
        return (await this.getConnectedDevices()).map(this.filterAudioOutputDevices)
    }

    private filterAudioInputDevices(devices: MediaDeviceInfo[]) {
        return devices.filter(device => device.kind === "audioinput")
    }
    private filterVideoInputDevices(devices: MediaDeviceInfo[]) {
        return devices.filter(device => device.kind === "videoinput")
    }

    private filterAudioOutputDevices(devices: MediaDeviceInfo[]) {
        return devices.filter(device => device.kind === "audiooutput")
    }
}

export class MediaStreamController {
    constructor(
        private eventBus: EventBus,
        private stream: MediaStream
    ) {}

    switchAudioOutput(deviceId: string, mediaElement: HTMLMediaElement) {
        if (typeof mediaElement.setSinkId === 'undefined') {
            this.emit("switch-audio-output:error", 'setSinkId() not supported in this browser.');
            return;
        }
        try {
            mediaElement.setSinkId(deviceId)
            this.emit("switch-audio-output", deviceId)
        } catch (error) {
            this.emit("switch-audio-output:error", error)
        }
    }

    toggleAudio() {
        for (const track of this.stream.getAudioTracks()) {
            track.enabled = !track.enabled
            this.emit("toggle-audio", track)
        }
    }

    toggleVideo() {
        for (const track of this.stream.getVideoTracks()) {
            track.enabled = !track.enabled
            this.emit("toggle-video", track)
        }
    }

    release() {
        const tracks = this.stream.getTracks()
        this.stopTracks(tracks)
    }

    private stopTracks(tracks: MediaStreamTrack[]) {
        for (const track of tracks) {
            this.emit("track-removed", track)
            track.stop()
        }
    }

    private emit(event: string, ...args: any[]) {
        this.eventBus.emit(`media-stream:${event}`, ...args)
    }
}

export class MediaController {
    public stream: MediaStreamController;

    constructor(private eventBus: EventBus, private meadiaStream: MediaStream) {
        this.stream = new MediaStreamController(this.eventBus, this.meadiaStream)
       
        this.eventBus.on("media:switch-camera:before", (stream: MediaStreamController) => {
            stream.release()
        })

        this.eventBus.on("media:switch-microphone:before", (stream: MediaStreamController) => {
            stream.release()
        })
    }

    async switchCamera(deviceId: string) {        
        const constraint = {
            audio: true,
            video: {
                deviceId: { exact: deviceId }
            }
        }

        try {
            this.emit("switch-camera:before", this.stream)

            const stream = await navigator.mediaDevices.getUserMedia(constraint)
            this.stream = new MediaStreamController(this.eventBus, stream)

            this.emit("switch-camera", this.stream)
        } catch (error) {
            this.emit("switch-camera:error", error)
        }
    }

    async switchMicrophone(deviceId: string) {
        const constraint = {
            audio: {
                deviceId: { exact: deviceId }
            },
            video: false
        }

        try {
            this.emit("switch-microphone:before", this.stream)

            const stream = await navigator.mediaDevices.getUserMedia(constraint)
            this.stream = new MediaStreamController(this.eventBus, stream)

            this.emit("switch-microphone", stream)
        } catch (error) {
            this.emit("switch-microphone:error", error)
        }
    }



    private emit(event: string, ...args: any[]) {
        this.emit(`media:${event}`, ...args)
    }
}

export class MediaSource {
    constructor(private eventBus: EventBus, private logger: Logger) {}
    
    async acquire(constraints: MediaConstraints) {
        try {
            const stream = await navigator.mediaDevices.getUserMedia(constraints)
            this.eventBus.emit("acquire:success", stream)
            this.logger.debug("Media acquired", stream)
            return new MediaController(this.eventBus, stream)
        } catch (error) {
            this.logger.error("Error acquiring media", error)
            this.eventBus.emit("acquire:error", error)
            return
        }
    }

    async acquireScreen(constraints: MediaConstraints) {
        if (!navigator.mediaDevices.getDisplayMedia) {
            this.eventBus.emit("acquire-screen:error", "Screen sharing not supported in this browser")
            this.logger.error("Screen sharing not supported in this browser")
            return;
        }
        try {
            const stream = await navigator.mediaDevices.getDisplayMedia(constraints)
            this.eventBus.emit("acquire-screen:success", stream)
            return new MediaStreamController(this.eventBus, stream)
        } catch (error) {
            this.logger.error("Error acquiring screen", error)
            this.eventBus.emit("acquire-screen:error", error)
        }
    }
}

export class RTC {
    private peer: Peer;

    constructor(
        private eventBus: EventBus,
    ) { }

    call() {
        this.peer = new Peer();
    }


}