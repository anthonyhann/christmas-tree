import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_PHOTOS,
  MAX_PHOTOS,
  clearStoredPhotos,
  dataUrlSize,
  loadStoredPhotos,
  photoUrl,
  readPhotoFiles,
  saveStoredPhotos,
  type Photo,
} from '../photos';

const STORAGE_KEY = 'aurora-noel:photos';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();

  get length(): number {
    return this.map.size;
  }

  clear(): void {
    this.map.clear();
  }

  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) ?? null) : null;
  }

  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.map.delete(key);
  }

  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

let originalStorage: PropertyDescriptor | undefined;

beforeEach(() => {
  originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    value: new MemoryStorage(),
    configurable: true,
    writable: true,
  });
});

afterEach(() => {
  if (originalStorage) {
    Object.defineProperty(globalThis, 'localStorage', originalStorage);
  } else {
    Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

describe('photoUrl', () => {
  it('joins against the root base with exactly one slash', () => {
    expect(photoUrl('photos/photo-1.jpg', '/')).toBe('/photos/photo-1.jpg');
  });

  it('joins against a nested base with exactly one slash', () => {
    expect(photoUrl('photos/photo-1.jpg', '/aurora-noel/')).toBe('/aurora-noel/photos/photo-1.jpg');
  });

  it('never produces a doubled slash for an absolute asset path', () => {
    expect(photoUrl('/photos/photo-1.jpg', '/')).toBe('/photos/photo-1.jpg');
    expect(photoUrl('/photos/photo-1.jpg', '/aurora-noel/')).toBe('/aurora-noel/photos/photo-1.jpg');
    expect(photoUrl('photos/photo-1.jpg', '/aurora-noel')).toBe('/aurora-noel/photos/photo-1.jpg');
  });

  it('leaves data and absolute URLs untouched', () => {
    const dataUrl = 'data:image/jpeg;base64,AAAA';
    expect(photoUrl(dataUrl, '/aurora-noel/')).toBe(dataUrl);
    expect(photoUrl('https://example.com/a.jpg', '/')).toBe('https://example.com/a.jpg');
  });

  it('defaults to the root base', () => {
    expect(photoUrl('photos/photo-2.jpg')).toBe('/photos/photo-2.jpg');
  });
});

describe('dataUrlSize', () => {
  it('decodes the payload length without padding', () => {
    expect(dataUrlSize('data:image/jpeg;base64,AAAA')).toBe(3);
  });

  it('subtracts one padding character', () => {
    expect(dataUrlSize('data:image/jpeg;base64,AAA=')).toBe(2);
  });

  it('subtracts two padding characters', () => {
    expect(dataUrlSize('data:image/jpeg;base64,AA==')).toBe(1);
  });

  it('returns zero for an empty payload', () => {
    expect(dataUrlSize('data:image/jpeg;base64,')).toBe(0);
    expect(dataUrlSize('')).toBe(0);
  });

  it('approximates a real JPEG data URL', () => {
    const payload = 'A'.repeat(4096);
    expect(dataUrlSize(`data:image/jpeg;base64,${payload}`)).toBe(3072);
  });
});

describe('stored photos', () => {
  it('round-trips a photo list', () => {
    const photos: Photo[] = [
      { id: 'u1', url: 'data:image/jpeg;base64,AAAA', caption: 'first' },
      { id: 'u2', url: 'data:image/jpeg;base64,BBBB' },
    ];
    saveStoredPhotos(photos);
    expect(loadStoredPhotos()).toEqual(photos);
  });

  it('returns an empty array when nothing is stored', () => {
    expect(loadStoredPhotos()).toEqual([]);
  });

  it('writes to the documented storage key', () => {
    saveStoredPhotos([{ id: 'u1', url: 'data:image/jpeg;base64,AAAA' }]);
    expect(globalThis.localStorage.getItem(STORAGE_KEY)).not.toBeNull();
  });

  it('clears the stored list', () => {
    saveStoredPhotos([{ id: 'u1', url: 'data:image/jpeg;base64,AAAA' }]);
    clearStoredPhotos();
    expect(loadStoredPhotos()).toEqual([]);
    expect(globalThis.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('returns an empty array for malformed JSON', () => {
    globalThis.localStorage.setItem(STORAGE_KEY, '{not json');
    expect(loadStoredPhotos()).toEqual([]);
  });

  it('returns an empty array when the stored value is not a list', () => {
    globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify({ id: 'u1' }));
    expect(loadStoredPhotos()).toEqual([]);
  });

  it('drops entries that are not photos', () => {
    globalThis.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([{ id: 'u1', url: 'a.jpg' }, { id: 2 }, null, 'nope', { url: 'b.jpg' }]),
    );
    expect(loadStoredPhotos()).toEqual([{ id: 'u1', url: 'a.jpg' }]);
  });

  it('swallows storage failures', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: {
        getItem() {
          throw new Error('denied');
        },
        setItem() {
          throw new Error('denied');
        },
        removeItem() {
          throw new Error('denied');
        },
      },
      configurable: true,
      writable: true,
    });
    expect(loadStoredPhotos()).toEqual([]);
    expect(() => saveStoredPhotos([{ id: 'u1', url: 'a.jpg' }])).not.toThrow();
    expect(() => clearStoredPhotos()).not.toThrow();
  });
});

describe('readPhotoFiles', () => {
  it('resolves to an empty array for an empty input', async () => {
    await expect(readPhotoFiles([])).resolves.toEqual([]);
  });

  it('resolves to an empty array for an empty FileList-like input', async () => {
    const fileListLike = { length: 0, item: () => null } as unknown as FileList;
    await expect(readPhotoFiles([])).resolves.toEqual([]);
    await expect(readPhotoFiles(fileListLike)).resolves.toEqual([]);
  });
});

describe('constants', () => {
  it('exposes six default photos with the documented ids and urls', () => {
    expect(DEFAULT_PHOTOS).toHaveLength(6);
    expect(DEFAULT_PHOTOS.map((photo) => photo.id)).toEqual(['p1', 'p2', 'p3', 'p4', 'p5', 'p6']);
    expect(DEFAULT_PHOTOS.map((photo) => photo.url)).toEqual([
      'photos/photo-1.jpg',
      'photos/photo-2.jpg',
      'photos/photo-3.jpg',
      'photos/photo-4.jpg',
      'photos/photo-5.jpg',
      'photos/photo-6.jpg',
    ]);
  });

  it('caps imports at forty photos', () => {
    expect(MAX_PHOTOS).toBe(40);
  });
});
