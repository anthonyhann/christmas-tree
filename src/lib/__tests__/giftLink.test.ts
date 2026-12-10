import { describe, expect, it } from 'vitest';
import { decodeGiftLink, encodeGiftLink, MAX_LINK_PHOTOS } from '../giftLink';
import { DEFAULT_DECOR } from '../decor';

const sample = {
  from: '小林',
  to: '小美',
  message: '圣诞快乐',
  photos: ['photos/photo-1.jpg', 'photos/photo-2.jpg'],
  decor: DEFAULT_DECOR,
};

describe('礼物链接编解码', () => {
  it('往返后保留祝福语和照片', () => {
    const link = encodeGiftLink(sample, 'https://x.dev', '/app/');
    const decoded = decodeGiftLink(link.slice(link.indexOf('#')));
    expect(decoded?.from).toBe('小林');
    expect(decoded?.to).toBe('小美');
    expect(decoded?.message).toBe('圣诞快乐');
    expect(decoded?.photos).toEqual(sample.photos);
  });

  it('往返后保留布置配置', () => {
    const link = encodeGiftLink({ ...sample, decor: { ...DEFAULT_DECOR, lightTheme: 'candy', ornamentCount: 12, theme: 'midnight' } }, 'https://x.dev', '/');
    const decoded = decodeGiftLink(link.slice(link.indexOf('#')));
    expect(decoded?.decor?.lightTheme).toBe('candy');
    expect(decoded?.decor?.ornamentCount).toBe(12);
    expect(decoded?.decor?.theme).toBe('midnight');
  });

  it('旧链接缺少 to 字段时解码为空字符串', () => {
    const encoded = encodeGiftLink(sample, 'https://x.dev', '/').split('#gift=')[1];
    const legacy = JSON.parse(decodeURIComponent(escape(atob(encoded))));
    delete legacy.to;
    const raw = '#gift=' + btoa(unescape(encodeURIComponent(JSON.stringify(legacy))));
    const decoded = decodeGiftLink(raw);
    expect(decoded?.to).toBe('');
    expect(decoded?.from).toBe('小林');
  });

  it('照片数量超过上限时截断', () => {
    const many = Array.from({ length: 30 }, (_, i) => `photos/p${i}.jpg`);
    const link = encodeGiftLink({ ...sample, photos: many }, 'https://x.dev', '/');
    const decoded = decodeGiftLink(link.slice(link.indexOf('#')));
    expect(decoded?.photos).toHaveLength(MAX_LINK_PHOTOS);
  });

  it('没有布置配置时解码出 null', () => {
    const link = encodeGiftLink({ ...sample, decor: null }, 'https://x.dev', '/');
    expect(decodeGiftLink(link.slice(link.indexOf('#')))?.decor).toBeNull();
  });

  it('非法 hash 返回 null', () => {
    expect(decodeGiftLink('')).toBeNull();
    expect(decodeGiftLink('#other=1')).toBeNull();
    expect(decodeGiftLink('#gift=!!!not-base64!!!')).toBeNull();
    expect(decodeGiftLink('#gift=' + btoa('not json'))).toBeNull();
    expect(decodeGiftLink('#gift=' + btoa(JSON.stringify([1, 2])))).toBeNull();
  });

  it('链接里的布置配置会被收敛成合法值', () => {
    const evil = { from: '', to: '', message: '', photos: [], decor: { lightCount: 99999, lightTheme: 'nope', starStyle: 42 } };
    const link = encodeGiftLink(evil as never, 'https://x.dev', '/');
    const decoded = decodeGiftLink(link.slice(link.indexOf('#')));
    expect(decoded?.decor?.lightTheme).toBe(DEFAULT_DECOR.lightTheme);
    expect(decoded?.decor?.starStyle).toBe(DEFAULT_DECOR.starStyle);
    expect(decoded?.decor?.lightCount).toBeLessThanOrEqual(900);
  });

  it('超长字段被截断', () => {
    const long = 'x'.repeat(500);
    const link = encodeGiftLink({ ...sample, from: long, message: long }, 'https://x.dev', '/');
    const decoded = decodeGiftLink(link.slice(link.indexOf('#')));
    expect(decoded?.from.length).toBeLessThanOrEqual(24);
    expect(decoded?.message.length).toBeLessThanOrEqual(120);
  });

  it('非字符串照片被丢弃', () => {
    const raw = '#gift=' + btoa(JSON.stringify({ from: '', to: '', message: '', photos: ['ok', 5, null, 'fine'] }));
    expect(decodeGiftLink(raw)?.photos).toEqual(['ok', 'fine']);
  });
});
