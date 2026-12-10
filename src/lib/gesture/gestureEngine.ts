import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import { loadHandLandmarker, type HandLandmarkerHandle, type HandLandmarkerOptions } from './handLandmarker';
import { OneEuroFilter } from './oneEuro';
import type { GestureController, GestureFrame, GestureState } from './types';

/** Options accepted by {@link createGestureController}. */
export type GestureControllerOptions = {
  /** how often to run detection, Hz. default 30 */
  targetHz?: number;
  /** signal smoothing strength 0..1, higher = smoother. default 0.6 */
  smoothing?: number;
  /** where the model/wasm live; forwarded to loadHandLandmarker */
  landmarker?: HandLandmarkerOptions;
};

type FrameListener = (frame: GestureFrame) => void;
type StateListener = (state: GestureState, detail?: string) => void;

const DEFAULT_TARGET_HZ = 30;
const DEFAULT_SMOOTHING = 0.6;
const LOST_AFTER_MS = 700;
const MIN_CUTOFF_FAST = 4.0;
const MIN_CUTOFF_SMOOTH = 0.6;
const BETA_FAST = 0.5;
const BETA_SMOOTH = 0.005;
const PINCH_ON = 0.75;
const PINCH_OFF = 0.45;
const MIN_SCALE = 0.02;
const MAX_SCALE = 0.5;
const SPREAD_CLOSED = 0.9;
const SPREAD_OPEN = 2.0;
const PINCH_TOUCH = 0.15;
const PINCH_FAR = 0.55;
const TIP_INDICES = [4, 8, 12, 16, 20] as const;
const INDEX_TIP = 8;
const PALM_INDICES = [0, 5, 9, 13, 17] as const;

function clamp01(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function clampRange(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return value < min ? min : value > max ? max : value;
}

function lerp(from: number, to: number, amount: number): number {
  return from + (to - from) * amount;
}

function readPoint(landmarks: readonly NormalizedLandmark[], index: number): { x: number; y: number } {
  const point = landmarks[index];
  if (point === undefined) {
    return { x: 0, y: 0 };
  }
  const x = Number.isFinite(point.x) ? point.x : 0;
  const y = Number.isFinite(point.y) ? point.y : 0;
  return { x, y };
}

function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

type HandFeatures = {
  openness: number;
  pinch: number;
  x: number;
  y: number;
  cursorX: number;
  cursorY: number;
};

function extractFeatures(landmarks: readonly NormalizedLandmark[]): HandFeatures | null {
  if (landmarks.length < 21) {
    return null;
  }
  const wrist = readPoint(landmarks, 0);
  const middleMcp = readPoint(landmarks, 9);
  const scale = clampRange(distance(wrist, middleMcp), MIN_SCALE, MAX_SCALE);

  let spread = 0;
  for (const index of TIP_INDICES) {
    spread += distance(readPoint(landmarks, index), wrist) / scale;
  }
  spread /= TIP_INDICES.length;

  const pinchDistance = distance(readPoint(landmarks, 4), readPoint(landmarks, 8)) / scale;

  let centerX = 0;
  let centerY = 0;
  for (const index of PALM_INDICES) {
    const point = readPoint(landmarks, index);
    centerX += point.x;
    centerY += point.y;
  }
  centerX /= PALM_INDICES.length;
  centerY /= PALM_INDICES.length;

  const indexTip = readPoint(landmarks, INDEX_TIP);

  return {
    openness: clamp01((spread - SPREAD_CLOSED) / (SPREAD_OPEN - SPREAD_CLOSED)),
    pinch: clamp01(1 - (pinchDistance - PINCH_TOUCH) / (PINCH_FAR - PINCH_TOUCH)),
    x: clamp01(1 - centerX),
    y: clamp01(centerY),
    cursorX: clamp01(1 - indexTip.x),
    cursorY: clamp01(indexTip.y),
  };
}

function initialFrame(): GestureFrame {
  return { openness: 0, pinch: 0, x: 0, y: 0, cursorX: 0.5, cursorY: 0.5, present: false, t: 0, pinchActive: false, rawOpenness: 0, held: false };
}

function describeError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

function errorName(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'name' in error) {
    const name = (error as { name: unknown }).name;
    if (typeof name === 'string') {
      return name;
    }
  }
  return '';
}

function browserAvailable(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined';
}

/**
 * Creates a webcam hand-tracking controller. Detection runs on
 * requestAnimationFrame at `targetHz`, every output is smoothed with a One
 * Euro filter, and no method ever throws: problems surface through
 * `state`/`onState` instead.
 */
export function createGestureController(options: GestureControllerOptions = {}): GestureController {
  const targetHz = clampRange(options.targetHz ?? DEFAULT_TARGET_HZ, 1, 120);
  const intervalMs = 1000 / targetHz;
  const smoothing = clamp01(options.smoothing ?? DEFAULT_SMOOTHING);
  const minCutoff = lerp(MIN_CUTOFF_FAST, MIN_CUTOFF_SMOOTH, smoothing);
  const beta = lerp(BETA_FAST, BETA_SMOOTH, smoothing);

  const filterConfig = { minCutoff, beta, dCutoff: 1 };
  const filters = {
    openness: new OneEuroFilter(filterConfig),
    pinch: new OneEuroFilter(filterConfig),
    x: new OneEuroFilter(filterConfig),
    y: new OneEuroFilter(filterConfig),
    cursorX: new OneEuroFilter(filterConfig),
    cursorY: new OneEuroFilter(filterConfig),
  };

  const frameListeners = new Set<FrameListener>();
  const stateListeners = new Set<StateListener>();

  let state: GestureState = 'idle';
  let frame: GestureFrame = initialFrame();
  let video: HTMLVideoElement | null = null;
  let stream: MediaStream | null = null;
  let detector: HandLandmarkerHandle['landmarker'] | null = null;
  let rafId = 0;
  let running = false;
  let started = false;
  let session = 0;
  let lastTick = 0;
  let lastSeen = -Infinity;
  let lostEmitted = true;
  let pinchActive = false;
  let lastDetectTimestamp = 0;

  function emitFrame(next: GestureFrame): void {
    frame = next;
    for (const listener of [...frameListeners]) {
      try {
        listener(next);
      } catch {
        continue;
      }
    }
  }

  function setState(next: GestureState, detail?: string): void {
    state = next;
    for (const listener of [...stateListeners]) {
      try {
        listener(next, detail);
      } catch {
        continue;
      }
    }
  }

  function resetFilters(): void {
    filters.openness.reset();
    filters.pinch.reset();
    filters.x.reset();
    filters.y.reset();
    filters.cursorX.reset();
    filters.cursorY.reset();
  }

  function stopLoop(): void {
    if (rafId !== 0 && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafId);
    }
    rafId = 0;
    running = false;
  }

  function releaseStream(): void {
    if (stream !== null) {
      for (const track of stream.getTracks()) {
        try {
          track.stop();
        } catch {
          continue;
        }
      }
    }
    stream = null;
    if (video !== null) {
      video.srcObject = null;
    }
    video = null;
  }

  function handleVisibility(): void {
    if (typeof document === 'undefined') {
      return;
    }
    if (document.visibilityState === 'hidden') {
      stopLoop();
    } else if (started && detector !== null) {
      startLoop();
    }
  }

  function canDetect(): boolean {
    return video !== null && video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0;
  }

  function tick(now: number): void {
    if (!running) {
      rafId = 0;
      return;
    }
    rafId = requestAnimationFrame(tick);
    if (now - lastTick < intervalMs) {
      return;
    }
    lastTick = now;
    if (detector === null || !canDetect()) {
      return;
    }
    detect(now);
  }

  function detect(now: number): void {
    const activeVideo = video;
    const activeDetector = detector;
    if (activeVideo === null || activeDetector === null) {
      return;
    }

    const timestamp = Math.max(Math.round(now), lastDetectTimestamp + 1);
    lastDetectTimestamp = timestamp;

    let landmarks: readonly NormalizedLandmark[] | null = null;
    try {
      const result = activeDetector.detectForVideo(activeVideo, timestamp);
      const first = result.landmarks[0];
      landmarks = first !== undefined && first.length > 0 ? first : null;
    } catch {
      landmarks = null;
    }

    const features = landmarks === null ? null : extractFeatures(landmarks);
    if (features !== null) {
      lastSeen = now;
      lostEmitted = false;
      const seconds = now / 1000;
      pinchActive = pinchActive ? features.pinch >= PINCH_OFF : features.pinch > PINCH_ON;
      emitFrame({
        openness: clamp01(filters.openness.filter(features.openness, seconds)),
        pinch: clamp01(filters.pinch.filter(features.pinch, seconds)),
        x: clamp01(filters.x.filter(features.x, seconds)),
        y: clamp01(filters.y.filter(features.y, seconds)),
        cursorX: clamp01(filters.cursorX.filter(features.cursorX, seconds)),
        cursorY: clamp01(filters.cursorY.filter(features.cursorY, seconds)),
        present: true,
        t: now,
        pinchActive,
        rawOpenness: features.openness,
        held: false,
      });
      return;
    }

    if (now - lastSeen <= LOST_AFTER_MS) {
      emitFrame({ ...frame, present: true, t: now, held: true });
      return;
    }

    if (!lostEmitted) {
      lostEmitted = true;
      pinchActive = false;
      resetFilters();
      emitFrame({
        openness: 0,
        pinch: 0,
        x: frame.x,
        y: frame.y,
        cursorX: frame.cursorX,
        cursorY: frame.cursorY,
        present: false,
        t: now,
        pinchActive: false,
        rawOpenness: 0,
        held: false,
      });
    }
  }

  function startLoop(): void {
    if (running || typeof requestAnimationFrame !== 'function') {
      return;
    }
    running = true;
    lastTick = 0;
    rafId = requestAnimationFrame(tick);
  }

  async function start(nextVideo: HTMLVideoElement): Promise<void> {
    if (state === 'running' || state === 'requesting') {
      return;
    }
    if (!browserAvailable()) {
      setState('unsupported', '当前环境没有浏览器媒体设备');
      return;
    }
    const mediaDevices = navigator.mediaDevices;
    if (mediaDevices === undefined || typeof mediaDevices.getUserMedia !== 'function') {
      setState('unsupported', '浏览器不支持 getUserMedia');
      return;
    }

    video = nextVideo;
    started = true;
    const currentSession = session;
    setState('requesting');

    let mediaStream: MediaStream;
    try {
      mediaStream = await mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false,
      });
    } catch (error) {
      const name = errorName(error);
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        setState('denied', '摄像头权限被拒绝');
      } else if (name === 'NotFoundError' || name === 'OverconstrainedError') {
        setState('unsupported', `没有可用的摄像头（${name}）`);
      } else {
        setState('error', describeError(error));
      }
      video = null;
      started = false;
      return;
    }

    if (currentSession !== session) {
      for (const track of mediaStream.getTracks()) {
        track.stop();
      }
      video = null;
      return;
    }

    stream = mediaStream;
    nextVideo.srcObject = mediaStream;
    nextVideo.muted = true;
    nextVideo.playsInline = true;
    try {
      await nextVideo.play();
    } catch (error) {
      releaseStream();
      started = false;
      setState('error', describeError(error));
      return;
    }

    if (currentSession !== session) {
      releaseStream();
      return;
    }

    let handle: HandLandmarkerHandle;
    try {
      handle = await loadHandLandmarker(options.landmarker ?? {});
    } catch (error) {
      releaseStream();
      started = false;
      setState('error', describeError(error));
      return;
    }

    if (currentSession !== session) {
      releaseStream();
      return;
    }

    detector = handle.landmarker;
    lastSeen = -Infinity;
    lostEmitted = false;
    document.addEventListener('visibilitychange', handleVisibility);
    if (document.visibilityState !== 'hidden') {
      startLoop();
    }
    setState('running');
  }

  function stop(): void {
    session += 1;
    stopLoop();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibility);
    }
    releaseStream();
    detector = null;
    started = false;
    video = null;
    lastSeen = -Infinity;
    lostEmitted = true;
    pinchActive = false;
    lastDetectTimestamp = 0;
    resetFilters();
    frame = initialFrame();
    if (state !== 'idle') {
      setState('idle');
    }
  }

  return {
    start,
    stop,
    get state(): GestureState {
      return state;
    },
    get frame(): GestureFrame {
      return frame;
    },
    onFrame(cb: FrameListener): () => void {
      frameListeners.add(cb);
      return () => {
        frameListeners.delete(cb);
      };
    },
    onState(cb: StateListener): () => void {
      stateListeners.add(cb);
      return () => {
        stateListeners.delete(cb);
      };
    },
  };
}
