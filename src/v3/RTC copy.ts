import * as TE from "fp-ts/TaskEither";
import * as E from "fp-ts/Either";
import * as A from "fp-ts/Array";
import { pipe } from "fp-ts/function";
import Peer from "peerjs";

// -----------------------------------------------------------------------------
// Error Types
// -----------------------------------------------------------------------------

export type MediaError =
  | { readonly _tag: "EnumerateDevicesError"; readonly cause: unknown }
  | { readonly _tag: "GetUserMediaError"; readonly cause: unknown }
  | { readonly _tag: "GetDisplayMediaError"; readonly cause: unknown }
  | { readonly _tag: "ScreenShareNotSupported" }
  | { readonly _tag: "SetSinkIdNotSupported" }
  | { readonly _tag: "SetSinkIdError"; readonly cause: unknown }
  | { readonly _tag: "NoVideoTrackFound" }
  | { readonly _tag: "AcquireStreamError"; readonly cause: unknown };

const enumerateDevicesError = (cause: unknown): MediaError => ({
  _tag: "EnumerateDevicesError",
  cause,
});

const getUserMediaError = (cause: unknown): MediaError => ({
  _tag: "GetUserMediaError",
  cause,
});

const getDisplayMediaError = (cause: unknown): MediaError => ({
  _tag: "GetDisplayMediaError",
  cause,
});

const screenShareNotSupported: MediaError = {
  _tag: "ScreenShareNotSupported",
};

const setSinkIdNotSupported: MediaError = {
  _tag: "SetSinkIdNotSupported",
};

const setSinkIdError = (cause: unknown): MediaError => ({
  _tag: "SetSinkIdError",
  cause,
});

const noVideoTrackFound: MediaError = {
  _tag: "NoVideoTrackFound",
};

// acquireStreamError reserved for future use

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

export interface MediaConstraints {
  readonly audio: boolean | MediaTrackConstraints;
  readonly video: boolean | MediaTrackConstraints;
}

export type DeviceKind = "audioinput" | "audiooutput" | "videoinput";

// -----------------------------------------------------------------------------
// MediaDevice Functions
// -----------------------------------------------------------------------------

export const getConnectedDevices: TE.TaskEither<
  MediaError,
  readonly MediaDeviceInfo[]
> = TE.tryCatch(
  () => navigator.mediaDevices.enumerateDevices(),
  enumerateDevicesError
);

const filterDevicesByKind =
  (kind: DeviceKind) =>
  (devices: readonly MediaDeviceInfo[]): readonly MediaDeviceInfo[] =>
    devices.filter((device) => device.kind === kind);

export const getDevices = (
  kind: DeviceKind
): TE.TaskEither<MediaError, readonly MediaDeviceInfo[]> =>
  pipe(getConnectedDevices, TE.map(filterDevicesByKind(kind)));

export const getAudioInputDevices: TE.TaskEither<
  MediaError,
  readonly MediaDeviceInfo[]
> = getDevices("audioinput");

export const getVideoDevices: TE.TaskEither<
  MediaError,
  readonly MediaDeviceInfo[]
> = getDevices("videoinput");

export const getAudioOutputDevices: TE.TaskEither<
  MediaError,
  readonly MediaDeviceInfo[]
> = getDevices("audiooutput");

// -----------------------------------------------------------------------------
// MediaStream Functions
// -----------------------------------------------------------------------------

export const acquireUserMedia = (
  constraints: MediaConstraints
): TE.TaskEither<MediaError, MediaStream> =>
  TE.tryCatch(
    () => navigator.mediaDevices.getUserMedia(constraints),
    getUserMediaError
  );

export const acquireDisplayMedia = (
  constraints: MediaConstraints
): TE.TaskEither<MediaError, MediaStream> =>
  pipe(
    TE.fromEither(
      typeof navigator.mediaDevices.getDisplayMedia === "function"
        ? E.right(undefined)
        : E.left(screenShareNotSupported)
    ),
    TE.flatMap(() =>
      TE.tryCatch(
        () => navigator.mediaDevices.getDisplayMedia(constraints),
        getDisplayMediaError
      )
    )
  );

export const toggleAudioTracks = (stream: MediaStream): MediaStream => {
  stream.getAudioTracks().forEach((track) => {
    track.enabled = !track.enabled;
  });
  return stream;
};

export const toggleVideoTracks = (stream: MediaStream): MediaStream => {
  stream.getVideoTracks().forEach((track) => {
    track.enabled = !track.enabled;
  });
  return stream;
};

export const stopTracks = (tracks: readonly MediaStreamTrack[]): void => {
  tracks.forEach((track) => track.stop());
};

export const releaseStream = (stream: MediaStream): void => {
  stopTracks(stream.getTracks());
};

// -----------------------------------------------------------------------------
// MediaStreamController Functions
// -----------------------------------------------------------------------------

export const switchAudioOutput =
  (mediaElement: HTMLMediaElement) =>
  (deviceId: string): TE.TaskEither<MediaError, void> =>
    pipe(
      TE.fromEither(
        typeof mediaElement.setSinkId === "undefined"
          ? E.left(setSinkIdNotSupported)
          : E.right(undefined)
      ),
      TE.flatMap(() =>
        TE.tryCatch(() => mediaElement.setSinkId(deviceId), setSinkIdError)
      )
    );

export const switchCamera =
  (stream: MediaStream, mediaElement: HTMLMediaElement) =>
  (deviceId: string): TE.TaskEither<MediaError, MediaStream> => {
    const constraints: MediaConstraints = {
      audio: true,
      video: { deviceId: { exact: deviceId } },
    };

    return pipe(
      TE.of(releaseStream(stream)),
      TE.flatMap(() => acquireUserMedia(constraints)),
      TE.tap((newStream) =>
        TE.of((mediaElement.srcObject = newStream))
      )
    );
  };

export const switchMicrophone =
  (stream: MediaStream) =>
  (deviceId: string): TE.TaskEither<MediaError, MediaStream> => {
    const constraints: MediaConstraints = {
      audio: { deviceId: { exact: deviceId } },
      video: false,
    };

    return pipe(
      TE.of(releaseStream(stream)),
      TE.flatMap(() => acquireUserMedia(constraints))
    );
  };

// -----------------------------------------------------------------------------
// RTCPeerConnection Functions
// -----------------------------------------------------------------------------

export const createPeerConnection = (
  config: RTCConfiguration
): RTCPeerConnection => new RTCPeerConnection(config);

export const closePeerConnection = (pc: RTCPeerConnection): void => {
  pc.close();
};

export const getVideoSender = (
  pc: RTCPeerConnection
): RTCRtpSender | undefined =>
  pc.getSenders().find((sender) => sender.track?.kind === "video");

export const switchPeerCamera =
  (pc: RTCPeerConnection) =>
  (deviceId: string): TE.TaskEither<MediaError, void> => {
    const constraints: MediaConstraints = {
      audio: true,
      video: { deviceId: { exact: deviceId } },
    };

    return pipe(
      acquireUserMedia(constraints),
      TE.flatMap((stream) =>
        pipe(
          stream.getVideoTracks()[0],
          E.fromNullable(noVideoTrackFound),
          TE.fromEither
        )
      ),
      TE.map((videoTrack) => {
        const sender = getVideoSender(pc);
        if (sender) {
          sender.replaceTrack(videoTrack);
        } else {
          pc.addTrack(videoTrack);
        }
      })
    );
  };

// -----------------------------------------------------------------------------
// RTC Module
// -----------------------------------------------------------------------------

export interface RTCContext {
  readonly peer: Peer;
}

export const createRTCContext = (): RTCContext => ({
  peer: new Peer(),
});

export const call =
  (_ctx: RTCContext) =>
  (_peerId: string): TE.TaskEither<MediaError, void> =>
    TE.of(undefined);
