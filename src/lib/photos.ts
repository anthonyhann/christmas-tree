/**
 * Photo texture registry: bundled placeholder snapshots plus the browser-side
 * helpers used to import, persist and size user-supplied images.
 */

/** A single photo texture: a stable id, a resolvable URL and an optional caption. */
export type Photo = {
  id: string;
  url: string;
  caption?: string;
};

/** The six bundled placeholder snapshots shipped in `public/photos/`. */
export const DEFAULT_PHOTOS: Photo[] = [
  { id: 'p1', url: 'photos/photo-1.jpg', caption: '金色暮光' },
  { id: 'p2', url: 'photos/photo-2.jpg', caption: '玫瑰色的雪' },
  { id: 'p3', url: 'photos/photo-3.jpg', caption: '青松与极光' },
  { id: 'p4', url: 'photos/photo-4.jpg', caption: '紫色星夜' },
  { id: 'p5', url: 'photos/photo-5.jpg', caption: '琥珀炉火' },
  { id: 'p6', url: 'photos/photo-6.jpg', caption: '初雪清晨' },
];

/** Maximum number of photos accepted from a single import. */
export const MAX_PHOTOS = 40;

/** localStorage key holding the user-imported photo list. */
const STORAGE_KEY = 'aurora-noel:photos';

/** Longest edge, in pixels, of an imported photo texture. */
const MAX_EDGE = 512;

/** JPEG quality used when encoding an imported photo texture. */
const JPEG_QUALITY = 0.82;

/**
 * Resolves an asset path against an optional base, joining with exactly one
 * slash and never producing a doubled separator.
 *
 * @param path - Asset path such as `photos/photo-1.jpg`.
 * @param base - Deployment base, e.g. `/` or `/aurora-noel/`.
 * @returns The joined, leading-slash-safe URL.
 */
export function photoUrl(path: string, base = '/'): string {
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(path)) {
    return path;
  }
  const cleanPath = path.replace(/^\/+/, '');
  const prefix = base.replace(/\/+$/, '');
  if (prefix.length === 0) {
    return `/${cleanPath}`;
  }
  return `${prefix.startsWith('/') ? prefix : `/${prefix}`}/${cleanPath}`;
}

/**
 * Reads the persisted photo list from localStorage.
 *
 * @returns The stored photos, or an empty array when nothing valid is stored.
 */
export function loadStoredPhotos(): Photo[] {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isPhoto);
  } catch {
    return [];
  }
}

/**
 * Persists the photo list to localStorage. Silently does nothing on failure.
 *
 * @param photos - Photos to store.
 */
export function saveStoredPhotos(photos: Photo[]): void {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(photos));
  } catch {
    // Storage unavailable or quota exceeded — the in-memory list still works.
  }
}

/** Removes the persisted photo list from localStorage. */
export function clearStoredPhotos(): void {
  try {
    globalThis.localStorage?.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clear when storage is unavailable.
  }
}

/**
 * Center-crops and downscales image files to square JPEG textures.
 *
 * Non-image files are skipped rather than rejected, and at most
 * {@link MAX_PHOTOS} textures are returned.
 *
 * @param files - Files chosen by the user.
 * @returns The encoded photo textures, in input order.
 */
export async function readPhotoFiles(files: FileList | File[]): Promise<Photo[]> {
  if (typeof document === 'undefined') return [];

  const list = Array.from(files as ArrayLike<File>).slice(0, MAX_PHOTOS);
  const photos: Photo[] = [];

  for (let index = 0; index < list.length; index += 1) {
    const file = list[index];
    if (!file || !isImageFile(file)) continue;
    try {
      const dataUrl = await encodeSquareTexture(file);
      photos.push({ id: `u${index}-${randomSuffix()}`, url: dataUrl, caption: stripExtension(file.name) });
    } catch {
      // Unreadable or unsupported image — skip it and keep going.
    }
  }

  return photos.slice(0, MAX_PHOTOS);
}

/**
 * Estimates the decoded byte size of a data URL.
 *
 * @param dataUrl - A `data:` URL with a base64 payload.
 * @returns The approximate number of bytes the payload decodes to.
 */
export function dataUrlSize(dataUrl: string): number {
  const commaIndex = dataUrl.indexOf(',');
  const payload = commaIndex === -1 ? dataUrl : dataUrl.slice(commaIndex + 1);
  if (payload.length === 0) return 0;
  const padding = payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((payload.length * 3) / 4) - padding);
}

function isPhoto(value: unknown): value is Photo {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.id !== 'string' || typeof candidate.url !== 'string') return false;
  return candidate.caption === undefined || typeof candidate.caption === 'string';
}

function isImageFile(file: File): boolean {
  if (file.type.startsWith('image/')) return true;
  return /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(file.name);
}

function stripExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(0, dot) : name;
}

function randomSuffix(): string {
  return Math.random().toString(36).slice(2, 8);
}

async function encodeSquareTexture(file: File): Promise<string> {
  const source = await decodeImage(file);
  const sourceWidth = source.width;
  const sourceHeight = source.height;
  const side = Math.min(sourceWidth, sourceHeight);
  const scale = Math.min(1, MAX_EDGE / side);
  const size = Math.max(1, Math.round(side * scale));
  const offsetX = (sourceWidth - side) / 2;
  const offsetY = (sourceHeight - side) / 2;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('2D canvas is unavailable');
  context.drawImage(source.image, offsetX, offsetY, side, side, 0, 0, size, size);
  const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
  source.release();
  return dataUrl;
}

type DecodedImage = {
  image: CanvasImageSource;
  width: number;
  height: number;
  release: () => void;
};

async function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        image: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        release: () => bitmap.close(),
      };
    } catch {
      // Fall through to the HTMLImageElement path.
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await loadHtmlImage(objectUrl);
    return {
      image,
      width: image.naturalWidth || image.width,
      height: image.naturalHeight || image.height,
      release: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('image failed to decode'));
    image.src = src;
  });
}
