import type { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

/** Where the MediaPipe runtime and model live, and how to run it. */
export type HandLandmarkerOptions = {
  wasmRoot?: string;
  modelUrl?: string;
  delegate?: 'GPU' | 'CPU';
  delegateFallback?: boolean;
};

/** A ready-to-use landmarker plus which delegate actually won. */
export type HandLandmarkerHandle = {
  landmarker: HandLandmarker;
  /** true when the model actually runs on GPU */
  gpu: boolean;
};

type VisionModule = typeof import('@mediapipe/tasks-vision');

const MODEL_FILE_NAME = 'hand_landmarker.task';
const DEFAULT_DELEGATE: 'GPU' | 'CPU' = 'GPU';

let cacheKey: string | null = null;
let inflight: Promise<HandLandmarkerHandle> | null = null;

function readEnv(key: string): string | undefined {
  const env: unknown = import.meta.env;
  if (typeof env !== 'object' || env === null) {
    return undefined;
  }
  const value = (env as Record<string, unknown>)[key];
  return typeof value === 'string' ? value : undefined;
}

function baseUrl(): string {
  const value = readEnv('BASE_URL');
  return value !== undefined && value.length > 0 ? value : '/';
}

function joinUrl(base: string, path: string): string {
  return `${base.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}

function keyOf(options: HandLandmarkerOptions): string {
  return [options.wasmRoot ?? '', options.modelUrl ?? '', options.delegate ?? '', String(options.delegateFallback ?? true)].join('|');
}

/** A MediaPipe `.task` file is a zip bundle, so it carries this signature. */
const MODEL_MAGIC = [0x50, 0x4b, 0x03, 0x04];

/** MediaPipe prefixes the archive with a small padding header, so scan for it. */
const HEADER_SCAN_BYTES = 64;

/**
 * Reports whether the buffer is a model bundle. The signature is searched for
 * rather than read at offset 0 because of that padding header.
 */
function looksLikeModel(bytes: Uint8Array): boolean {
  const limit = Math.min(bytes.length, HEADER_SCAN_BYTES);
  for (let start = 0; start + MODEL_MAGIC.length <= limit; start += 1) {
    if (MODEL_MAGIC.every((byte, index) => bytes[start + index] === byte)) {
      return true;
    }
  }
  return false;
}

/**
 * Downloads the model and hands MediaPipe a blob URL.
 *
 * The download is validated first because dev servers with SPA fallback answer
 * a missing path with `index.html` and HTTP 200, and MediaPipe would then try
 * to read that HTML as a zip bundle and fail with a confusing archive error.
 */
async function resolveModelUrl(url: string): Promise<string> {
  if (typeof fetch !== 'function') {
    return url;
  }
  let response: Response;
  try {
    response = await fetch(url, { cache: 'no-store' });
  } catch {
    return url;
  }
  if (!response.ok) {
    throw new Error(
      `无法加载手部模型 ${MODEL_FILE_NAME}（HTTP ${response.status}）。请先运行 npm run predev 生成 public/mediapipe/${MODEL_FILE_NAME}。`,
    );
  }
  const type = response.headers.get('content-type') ?? '';
  if (type.includes('text/html')) {
    throw new Error(
      `手部模型 ${MODEL_FILE_NAME} 不存在，服务器返回的是网页而不是模型。请先运行 npm run predev 生成 public/mediapipe/${MODEL_FILE_NAME}。`,
    );
  }
  const buffer = new Uint8Array(await response.arrayBuffer());
  if (!looksLikeModel(buffer)) {
    throw new Error(
      `手部模型 ${MODEL_FILE_NAME} 不是有效的模型文件（${buffer.length} 字节）。请删除 public/mediapipe/${MODEL_FILE_NAME} 后重新运行 npm run predev。`,
    );
  }
  const blob = new Blob([buffer], { type: 'application/octet-stream' });
  return URL.createObjectURL(blob);
}

function isMissingModelError(error: unknown, modelUrl: string): boolean {
  const message = error instanceof Error ? error.message : String(error);
  const normalized = message.toLowerCase();
  return (
    normalized.includes('404') ||
    normalized.includes('not found') ||
    normalized.includes('aborted') ||
    normalized.includes(modelUrl.toLowerCase())
  );
}

function withModelHint(error: unknown, modelUrl: string): Error {
  const message = error instanceof Error ? error.message : String(error);
  return new Error(
    `手部模型 ${MODEL_FILE_NAME} 加载失败（${modelUrl}）：${message}。请先运行 npm run predev 生成 public/mediapipe/${MODEL_FILE_NAME}。`,
  );
}

async function createLandmarker(
  vision: VisionModule,
  wasmRoot: string,
  modelUrl: string,
  delegate: 'GPU' | 'CPU',
): Promise<HandLandmarker> {
  const resolver = vision.FilesetResolver as typeof FilesetResolver;
  const factory = vision.HandLandmarker as typeof HandLandmarker;
  const fileset = await resolver.forVisionTasks(wasmRoot);
  return factory.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: modelUrl, delegate },
    runningMode: 'VIDEO',
    numHands: 1,
    minHandDetectionConfidence: 0.5,
    minHandPresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
}

async function load(options: HandLandmarkerOptions): Promise<HandLandmarkerHandle> {
  const wasmRoot = options.wasmRoot ?? joinUrl(baseUrl(), 'mediapipe/wasm');
  const modelUrl = await resolveModelUrl(options.modelUrl ?? joinUrl(baseUrl(), `mediapipe/${MODEL_FILE_NAME}`));
  const delegate = options.delegate ?? DEFAULT_DELEGATE;
  const allowFallback = options.delegateFallback !== false;

  let vision: VisionModule;
  try {
    vision = await import('@mediapipe/tasks-vision');
  } catch (error) {
    throw new Error(`无法加载 MediaPipe 运行时：${error instanceof Error ? error.message : String(error)}`);
  }

  try {
    const landmarker = await createLandmarker(vision, wasmRoot, modelUrl, delegate);
    return { landmarker, gpu: delegate === 'GPU' };
  } catch (primaryError) {
    const shouldFallback = allowFallback && delegate === 'GPU' && !isMissingModelError(primaryError, modelUrl);
    if (!shouldFallback) {
      throw withModelHint(primaryError, modelUrl);
    }
    try {
      const landmarker = await createLandmarker(vision, wasmRoot, modelUrl, 'CPU');
      return { landmarker, gpu: false };
    } catch (fallbackError) {
      throw withModelHint(fallbackError, modelUrl);
    }
  }
}

/**
 * Loads (and caches) the MediaPipe HandLandmarker. Concurrent callers share a
 * single in-flight promise; a GPU failure transparently retries on CPU unless
 * `delegateFallback: false` is passed. The returned promise rejects only when
 * the model or the wasm runtime genuinely cannot be used.
 */
export function loadHandLandmarker(options: HandLandmarkerOptions = {}): Promise<HandLandmarkerHandle> {
  const key = keyOf(options);
  if (inflight !== null && cacheKey === key) {
    return inflight;
  }
  cacheKey = key;
  const pending = load(options).catch((error: unknown) => {
    cacheKey = null;
    inflight = null;
    throw error;
  });
  inflight = pending;
  return pending;
}

/** Drops the cached landmarker so the next call reloads it. Intended for tests. */
export function resetHandLandmarkerCache(): void {
  cacheKey = null;
  inflight = null;
}
