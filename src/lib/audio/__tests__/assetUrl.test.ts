import { describe, expect, it } from 'vitest';
import { assetUrl } from '../assetUrl';

describe('assetUrl', () => {
  it('joins a relative path onto the root base', () => {
    expect(assetUrl('audio/x.mp3', '/')).toBe('/audio/x.mp3');
  });

  it('joins a relative path onto a subpath base', () => {
    expect(assetUrl('audio/x.mp3', '/aurora-noel/')).toBe('/aurora-noel/audio/x.mp3');
  });

  it('defaults to the vite base when no base is injected', () => {
    expect(assetUrl('audio/x.mp3')).toBe('/audio/x.mp3');
  });

  it('strips leading slashes so the result never contains a double slash', () => {
    expect(assetUrl('/audio/x.mp3', '/')).toBe('/audio/x.mp3');
    expect(assetUrl('///audio/x.mp3', '/aurora-noel/')).toBe('/aurora-noel/audio/x.mp3');
    expect(assetUrl('./audio/x.mp3', '/')).toBe('/audio/x.mp3');
    expect(assetUrl('audio/x.mp3', '/aurora-noel')).toBe('/aurora-noel/audio/x.mp3');
    expect(assetUrl('audio/x.mp3', '/aurora-noel///')).toBe('/aurora-noel/audio/x.mp3');
  });

  it('keeps absolute urls untouched', () => {
    expect(assetUrl('https://cdn.example.com/a.mp3', '/aurora-noel/')).toBe('https://cdn.example.com/a.mp3');
    expect(assetUrl('//cdn.example.com/a.mp3', '/aurora-noel/')).toBe('/aurora-noel/cdn.example.com/a.mp3');
  });

  it('never emits a protocol-relative or doubled slash for relative paths', () => {
    expect(assetUrl('audio/x.mp3', '/aurora-noel/').includes('//')).toBe(false);
    expect(assetUrl('/audio/x.mp3', '/').includes('//')).toBe(false);
    expect(assetUrl('audio//x.mp3', '/')).toBe('/audio/x.mp3');
  });
});
