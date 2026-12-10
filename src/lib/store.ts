import { create } from 'zustand';
import type { Quality } from './motion';
import type { Photo } from './photos';
import { DEFAULT_DECOR, normalizeDecor, type DecorConfig } from './decor';

export type Stage = 'intro' | 'scene';
export type GestureMode = 'off' | 'starting' | 'on' | 'error';

type State = {
  stage: Stage;
  explode: number;
  exploded: boolean;
  focusedPhoto: string | null;
  photos: Photo[];
  quality: Quality;
  gesture: GestureMode;
  gestureDetail: string;
  musicPlaying: boolean;
  showHud: boolean;
  shareOpen: boolean;
  blessingOpen: boolean;
  /** 送礼人 */
  blessingFrom: string;
  /** 被祝福的人 */
  blessingTo: string;
  blessingMessage: string;
  decorOpen: boolean;
  decor: DecorConfig;
  photosOpen: boolean;
  /** 纯净模式：只留树和祝福语，隐藏全部控件 */
  pure: boolean;
  setStage: (stage: Stage) => void;
  setBlessingOpen: (open: boolean) => void;
  setBlessing: (from: string, to: string, message: string) => void;
  setDecorOpen: (open: boolean) => void;
  setPhotosOpen: (open: boolean) => void;
  setDecor: (decor: DecorConfig) => void;
  setPure: (pure: boolean) => void;
  patchDecor: (patch: Partial<DecorConfig>) => void;
  setExplode: (explode: number, exploded: boolean) => void;
  setFocusedPhoto: (id: string | null) => void;
  setPhotos: (photos: Photo[]) => void;
  setQuality: (quality: Quality) => void;
  setGesture: (mode: GestureMode, detail?: string) => void;
  setMusicPlaying: (playing: boolean) => void;
  toggleHud: () => void;
  setShareOpen: (open: boolean) => void;
};

/**
 * 初始化时的布置配置：优先取分享链接，其次取本机保存，最后用默认值。
 * 同步读取而不是放在 effect 里，避免面板挂载时的落盘 effect 用默认值覆盖已存配置。
 */
function initialDecor(): DecorConfig {
  if (typeof window === 'undefined') return DEFAULT_DECOR;
  try {
    const match = /#gift=(.+)$/.exec(window.location.hash);
    if (match) {
      const parsed: unknown = JSON.parse(decodeURIComponent(escape(atob(match[1]))));
      if (typeof parsed === 'object' && parsed !== null && 'decor' in parsed) {
        return normalizeDecor((parsed as Record<string, unknown>).decor);
      }
    }
  } catch {
    return DEFAULT_DECOR;
  }
  try {
    const raw = window.localStorage.getItem('aurora-noel:decor');
    if (raw) return normalizeDecor(JSON.parse(raw));
  } catch {
    return DEFAULT_DECOR;
  }
  return DEFAULT_DECOR;
}

export const useScene = create<State>(set => ({
  stage: 'intro',
  explode: 0,
  exploded: false,
  focusedPhoto: null,
  photos: [],
  quality: 'high',
  gesture: 'off',
  gestureDetail: '',
  musicPlaying: false,
  showHud: false,
  shareOpen: false,
  blessingOpen: false,
  blessingFrom: '',
  blessingTo: '',
  blessingMessage: '愿今夜的光，都落在你身上。',
  decorOpen: false,
  decor: initialDecor(),
  photosOpen: false,
  pure: false,
  setStage: stage => set({ stage }),
  setBlessingOpen: blessingOpen => set({ blessingOpen }),
  setBlessing: (blessingFrom, blessingTo, blessingMessage) => set({ blessingFrom, blessingTo, blessingMessage }),
  setDecorOpen: decorOpen => set({ decorOpen }),
  setPhotosOpen: photosOpen => set({ photosOpen }),
  setPure: pure => set({ pure }),
  setDecor: decor => set({ decor }),
  patchDecor: patch => set(state => ({ decor: { ...state.decor, ...patch } })),
  setExplode: (explode, exploded) => set({ explode, exploded }),
  setFocusedPhoto: focusedPhoto => set({ focusedPhoto }),
  setPhotos: photos => set({ photos }),
  setQuality: quality => set({ quality }),
  setGesture: (gesture, gestureDetail = '') => set({ gesture, gestureDetail }),
  setMusicPlaying: musicPlaying => set({ musicPlaying }),
  toggleHud: () => set(state => ({ showHud: !state.showHud })),
  setShareOpen: shareOpen => set({ shareOpen }),
}));

/** 渲染循环里高频读取的值单独放一份，避免每帧触发 React 重渲染 */
export const live = {
  explodeTarget: 0,
  explode: 0,
  handX: 0.5,
  handY: 0.5,
  handPresent: false,
  pinchActive: false,
  pointerX: 0,
  pointerY: 0,
  /** 食指指尖位置（已镜像），用来驱动屏幕上的手部光标 */
  cursorX: 0.5,
  cursorY: 0.5,
  /** 场景每帧写入：离手部光标最近的相框 id，捏合时用它选中 */
  nearestPhotoId: null as string | null,
  /** 布置面板开着时为 true，此时拖拽装饰而不是旋转视角 */
  decorDragging: false,
};

/**
 * 散开意图按来源分开记录，有效值取三者的最大值。
 * 这样按住画面、手势、按钮/空格互不覆盖：按住时散开，松手后回到手势或按钮给出的状态。
 */
export type ExplodeSource = 'gesture' | 'hold' | 'toggle';
const intents: Record<ExplodeSource, number> = { gesture: 0, hold: 0, toggle: 0 };

/** 写入某个来源的散开意图，并同步出最终目标值 */
export function setExplodeIntent(source: ExplodeSource, value: number): void {
  intents[source] = value > 0 ? 1 : 0;
  live.explodeTarget = Math.max(intents.gesture, intents.hold, intents.toggle);
}

/** 读取某个来源当前的散开意图 */
export function getExplodeIntent(source: ExplodeSource): number {
  return intents[source];
}
