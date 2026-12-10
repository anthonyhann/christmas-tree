/** Lifecycle of the webcam hand-tracking pipeline. */
export type GestureState = 'idle' | 'requesting' | 'running' | 'denied' | 'unsupported' | 'error';

/** One smoothed control frame derived from the hand landmarks. */
export type GestureFrame = {
  /** 0 = closed fist, 1 = wide open palm */
  openness: number;
  /** 0 = not pinching, 1 = thumb+index touching */
  pinch: number;
  /** normalized hand center in [0,1]x[0,1], x already mirrored to match a mirrored selfie preview */
  x: number;
  y: number;
  /** index fingertip in [0,1]x[0,1], x mirrored, drives the on-screen cursor */
  cursorX: number;
  cursorY: number;
  /** false when no hand is visible */
  present: boolean;
  /** timestamp in ms (performance.now) */
  t: number;
  /** debounced pinch with hysteresis, stable across the on/off thresholds */
  pinchActive: boolean;
  /** openness before smoothing, useful for thresholding without filter lag */
  rawOpenness: number;
  /** true while the hand is momentarily missing but still inside the grace window */
  held: boolean;
};

/** Imperative handle around the camera + MediaPipe detection loop. */
export type GestureController = {
  start(video: HTMLVideoElement): Promise<void>;
  stop(): void;
  readonly state: GestureState;
  /** latest frame, or a frame with present=false when nothing has been seen yet */
  readonly frame: GestureFrame;
  /** subscribe; returns unsubscribe */
  onFrame(cb: (frame: GestureFrame) => void): () => void;
  onState(cb: (state: GestureState, detail?: string) => void): () => void;
};
