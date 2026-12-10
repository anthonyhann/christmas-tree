import { normalizeDecor, type DecorConfig } from './decor';

/** 一份礼物的完整载荷：祝福语、照片、布置配置 */
export type GiftPayload = {
  from: string;
  /** 被祝福的人 */
  to: string;
  message: string;
  photos: string[];
  decor: DecorConfig | null;
};

/** 照片放进链接的数量上限，超出会让链接过长 */
export const MAX_LINK_PHOTOS = 12;

function encodeBase64(text: string): string {
  return btoa(unescape(encodeURIComponent(text)));
}

function decodeBase64(text: string): string {
  return decodeURIComponent(escape(atob(text)));
}

/**
 * 把礼物载荷编码成分享链接。
 *
 * @param payload - 祝福语、照片、布置配置
 * @param origin - 站点来源，默认取当前页面
 * @param pathname - 页面路径，默认取当前页面
 * @returns 形如 `https://host/path#gift=...` 的链接
 */
export function encodeGiftLink(payload: GiftPayload, origin = location.origin, pathname = location.pathname): string {
  const body: Record<string, unknown> = {
    from: payload.from,
    to: payload.to,
    message: payload.message,
    photos: payload.photos.slice(0, MAX_LINK_PHOTOS),
  };
  if (payload.decor !== null) {
    body.decor = payload.decor;
  }
  return `${origin}${pathname}#gift=${encodeBase64(JSON.stringify(body))}`;
}

/**
 * 从 URL hash 解析礼物载荷。
 * 链接内容不可信，所以每一项都做类型校验；解析失败返回 null。
 *
 * @param hash - `location.hash`
 * @returns 合法载荷，或 null
 */
export function decodeGiftLink(hash: string): GiftPayload | null {
  const match = /#gift=(.+)$/.exec(hash);
  if (!match) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(decodeBase64(match[1]));
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;
  const record = parsed as Record<string, unknown>;
  return {
    from: typeof record.from === 'string' ? record.from.slice(0, 24) : '',
    to: typeof record.to === 'string' ? record.to.slice(0, 24) : '',
    message: typeof record.message === 'string' ? record.message.slice(0, 120) : '',
    photos: Array.isArray(record.photos)
      ? record.photos.filter((item): item is string => typeof item === 'string').slice(0, MAX_LINK_PHOTOS)
      : [],
    decor: record.decor === undefined ? null : normalizeDecor(record.decor),
  };
}

/** 读取本机保存的布置配置，没有就返回 null */
export function loadStoredDecor(): DecorConfig | null {
  try {
    const raw = localStorage.getItem('aurora-noel:decor');
    if (!raw) return null;
    return normalizeDecor(JSON.parse(raw));
  } catch {
    return null;
  }
}
