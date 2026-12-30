import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { prefer, preferences } from '../preferences';
import { readPicture, warmUp } from './reader';
import { Sightings } from './sightings';

export type CameraProblem = 'insecure' | 'denied' | 'missing' | 'failed';

export interface Camera {
  // For the element that shows the picture.
  attach: (element: HTMLVideoElement | null) => void;
  isRunning: boolean;
  problem: CameraProblem | null;
  hasLight: boolean;
  isLightOn: boolean;
  toggleLight: () => void;
  hasOthers: boolean;
  switchCamera: () => void;
}

// The frame that people aim with is a band across the picture. A little more is read, because nobody aims exactly.
const readWidth = 0.96;
const readHeight = 0.6;

const problemOf = (error: unknown): CameraProblem => {
  switch ((error as DOMException).name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'denied';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'missing';
    default:
      return 'failed';
  }
};

const askFor = (cameraId: string | null): MediaStreamConstraints => ({
  audio: false,
  video: {
    ...(cameraId === null ? { facingMode: { ideal: 'environment' } } : { deviceId: { exact: cameraId } }),
    width: { ideal: 1920 },
    height: { ideal: 1080 },
  },
});

async function openCamera(): Promise<MediaStream> {
  const { cameraId } = preferences();
  try {
    return await navigator.mediaDevices.getUserMedia(askFor(cameraId));
  } catch (error) {
    // The remembered camera may be gone, or have another id since.
    if (cameraId === null || problemOf(error) !== 'missing') {
      throw error;
    }

    prefer({ cameraId: null });
    return navigator.mediaDevices.getUserMedia(askFor(null));
  }
}

interface Opened {
  stream: MediaStream;
  hasLight: boolean;
  cameras: string[];
}

async function describe(stream: MediaStream): Promise<Opened> {
  const [track] = stream.getVideoTracks();
  const abilities = (track?.getCapabilities?.() ?? {}) as MediaTrackCapabilities & { torch?: boolean };
  const devices = await navigator.mediaDevices.enumerateDevices();
  return { stream, hasLight: abilities.torch === true, cameras: devices.filter(({ kind }) => kind === 'videoinput').map(({ deviceId }) => deviceId) };
}

// Holds the camera until the returned function lets it go, also when that is before it was given.
function holdCamera(onOpen: (opened: Opened) => void, onProblem: (problem: CameraProblem) => void): () => void {
  const letGo = new AbortController();
  openCamera()
    .then(async (stream) => {
      const stop = () => stream.getTracks().forEach((track) => track.stop());
      letGo.signal.addEventListener('abort', stop);
      if (letGo.signal.aborted) {
        stop();
        return;
      }

      onOpen(await describe(stream));
    })
    .catch((error: unknown) => {
      if (!letGo.signal.aborted) {
        onProblem(problemOf(error));
      }
    });
  return () => letGo.abort();
}

const show = (video: HTMLVideoElement, stream: MediaStream): Promise<void> => {
  video.srcObject = stream;
  return video.play();
};

// Now and then a camera is given and shows nothing at all. Asking for it again helps, and otherwise it does not come.
const patience = 5_000;
const mostTries = 3;

// Runs the camera while the screen is open and in sight, and reports every code that is scanned, except while it rests.
export function useCamera(onCode: (code: string) => void, isResting: boolean): Camera {
  const [element, setElement] = useState<HTMLVideoElement | null>(null);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [problem, setProblem] = useState<CameraProblem | null>(navigator.mediaDevices === undefined ? (window.isSecureContext ? 'missing' : 'insecure') : null);
  const [isLightOn, setIsLightOn] = useState(false);
  const [round, setRound] = useState(0);
  const report = useEffectEvent(onCode);

  useEffect(() => {
    if (navigator.mediaDevices === undefined) {
      return undefined;
    }

    warmUp();
    const letGo = holdCamera((camera) => {
      setIsLightOn(false);
      setProblem(null);
      setOpened(camera);
    }, setProblem);
    return () => {
      letGo();
      setOpened(null);
      setIsRunning(false);
    };
  }, [round]);

  // A phone takes the camera away when the app goes out of sight, so it is asked for again.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        setRound((previous) => previous + 1);
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  useEffect(() => {
    if (element !== null && opened !== null) {
      show(element, opened.stream).then(
        () => setIsRunning(true),
        () => undefined,
      );
    }
  }, [element, opened]);

  const tries = useRef(0);
  useEffect(() => {
    if (isRunning) {
      tries.current = 0;
      return undefined;
    }

    if (opened === null || tries.current >= mostTries) {
      return undefined;
    }

    const timer = setTimeout(() => {
      if (document.visibilityState === 'visible') {
        tries.current += 1;
        setRound((previous) => previous + 1);
      }
    }, patience);
    return () => clearTimeout(timer);
  }, [opened, isRunning]);

  useEffect(() => (element === null || opened === null || isResting ? undefined : watch(element, (code) => report(code))), [element, opened, isResting]);

  const toggleLight = () => {
    const [track] = opened?.stream.getVideoTracks() ?? [];
    track?.applyConstraints({ advanced: [{ torch: !isLightOn } as MediaTrackConstraintSet] }).then(
      () => setIsLightOn(!isLightOn),
      () => setOpened((camera) => camera && { ...camera, hasLight: false }),
    );
  };

  const cameras = opened?.cameras ?? [];
  const switchCamera = () => {
    const now = opened?.stream.getVideoTracks()[0]?.getSettings().deviceId;
    const next = cameras[(cameras.indexOf(now ?? '') + 1) % cameras.length];
    if (next !== undefined) {
      prefer({ cameraId: next });
      setRound((previous) => previous + 1);
    }
  };

  return { attach: setElement, isRunning, problem, hasLight: opened?.hasLight ?? false, isLightOn, toggleLight, hasOthers: cameras.length > 1, switchCamera };
}

// A browser tells about each new picture, but WebKit, the engine of an iPhone, leaves some out for seconds on end.
const longestWait = 150;

// Calls once, at the next picture of the camera or when that takes too long. Returns what takes the question back.
function onNextPicture(video: HTMLVideoElement, look: () => void): () => void {
  const hasFrames = 'requestVideoFrameCallback' in video;
  const forget = () => {
    clearTimeout(timer);
    if (hasFrames) {
      video.cancelVideoFrameCallback(handle);
    } else {
      cancelAnimationFrame(handle);
    }
  };
  const answer = () => {
    forget();
    look();
  };
  const timer = setTimeout(answer, longestWait);
  const handle = hasFrames ? video.requestVideoFrameCallback(answer) : requestAnimationFrame(answer);
  return forget;
}

// Reads picture after picture, the next one only when the last one is done, so a slow phone does not fall behind.
function watch(video: HTMLVideoElement, onCode: (code: string) => void): () => void {
  const sightings = new Sightings();
  let isOver = false;
  let forget: (() => void) | undefined;
  const next = () => {
    if (!isOver) {
      forget = onNextPicture(video, () => void look());
    }
  };
  const look = async () => {
    const { videoWidth: width, videoHeight: height } = video;
    if (width > 0 && !document.hidden) {
      try {
        const part = { width: Math.round(width * readWidth), height: Math.round(height * readHeight) };
        const picture = await createImageBitmap(video, Math.round((width - part.width) / 2), Math.round((height - part.height) / 2), part.width, part.height);
        const [code] = await readPicture(picture);
        const scanned = sightings.see(code, performance.now());
        if (scanned !== null && !isOver) {
          onCode(scanned);
        }
      } catch {
        // A camera that is just starting or stopping has no picture to give.
      }
    }

    next();
  };
  next();
  return () => {
    isOver = true;
    forget?.();
  };
}
