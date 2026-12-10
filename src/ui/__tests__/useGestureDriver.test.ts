// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { live } from '../../lib/store';
import { MOTION } from '../../lib/motion';
import type { GestureFrame, GestureState } from '../../lib/gesture/types';

type FrameListener = (frame: GestureFrame) => void;
type StateListener = (state: GestureState, detail?: string) => void;

const frameListeners = new Set<FrameListener>();
const stateListeners = new Set<StateListener>();
const stopSpy = vi.fn();
const startSpy = vi.fn(async () => {});

vi.mock('../../lib/gesture/gestureEngine', () => ({
  createGestureController: () => ({
    start: startSpy,
    stop: stopSpy,
    get state(): GestureState {
      return 'idle';
    },
    get frame(): GestureFrame {
      return { openness: 0, pinch: 0, x: 0, y: 0, cursorX: 0.5, cursorY: 0.5, present: false, t: 0, pinchActive: false, rawOpenness: 0, held: false };
    },
    onFrame: (cb: FrameListener) => {
      frameListeners.add(cb);
      return () => frameListeners.delete(cb);
    },
    onState: (cb: StateListener) => {
      stateListeners.add(cb);
      return () => stateListeners.delete(cb);
    },
  }),
}));

const emitFrame = (frame: Partial<GestureFrame>) => {
  const full: GestureFrame = {
    openness: 0,
    pinch: 0,
    x: 0.5,
    y: 0.5,
    cursorX: 0.5,
    cursorY: 0.5,
    present: true,
    t: 0,
    pinchActive: false,
    rawOpenness: 0,
    held: false,
    ...frame,
  };
  for (const listener of [...frameListeners]) listener(full);
};

const emitState = (state: GestureState, detail?: string) => {
  for (const listener of [...stateListeners]) listener(state, detail);
};

/** 用真实 React 运行时挂载 hook，避免引入额外测试依赖 */
async function mountDriver() {
  const React = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { useGestureDriver } = await import('../useGestureDriver');
  const { act } = await import('react');
  (globalThis as unknown as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

  const videoRef = { current: null } as React.RefObject<HTMLVideoElement | null>;
  let api: ReturnType<typeof useGestureDriver> | null = null;
  const Probe = () => {
    api = useGestureDriver(videoRef);
    return null;
  };

  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(React.createElement(Probe));
  });

  return {
    get api() {
      return api!;
    },
    act,
    unmount: async () => {
      await act(async () => {
        root.unmount();
      });
      container.remove();
    },
  };
}

describe('useGestureDriver', () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    live.explodeTarget = 0;
    live.handPresent = false;
    live.pinchActive = false;
    live.nearestPhotoId = null;
    const { useScene } = await import('../../lib/store');
    useScene.getState().setPhotos([
      { id: 'p1', url: 'photos/photo-1.jpg' },
      { id: 'p2', url: 'photos/photo-2.jpg' },
    ]);
    useScene.getState().setFocusedPhoto(null);
  });

  afterEach(() => {
    vi.useRealTimers();
    frameListeners.clear();
    stateListeners.clear();
    vi.clearAllMocks();
  });

  it('张开手掌散开，握拳聚合', async () => {
    const driver = await mountDriver();
    await vi.advanceTimersByTimeAsync(10);

    emitFrame({ rawOpenness: MOTION.gesture.openOn + 0.1 });
    expect(live.explodeTarget).toBe(1);

    emitFrame({ rawOpenness: MOTION.gesture.openOff - 0.1 });
    expect(live.explodeTarget).toBe(0);

    await driver.unmount();
  });

  it('手离开画面后树会还原', async () => {
    const driver = await mountDriver();
    emitFrame({ rawOpenness: 1 });
    expect(live.explodeTarget).toBe(1);

    emitFrame({ present: false });
    expect(live.explodeTarget).toBe(0);
    expect(live.handPresent).toBe(false);

    await driver.unmount();
  });

  it('丢失帧没到达时，看门狗仍会把树收回', async () => {
    const driver = await mountDriver();
    emitFrame({ rawOpenness: 1 });
    expect(live.explodeTarget).toBe(1);

    await vi.advanceTimersByTimeAsync(700);
    expect(live.explodeTarget).toBe(0);
    expect(live.handPresent).toBe(false);

    await driver.unmount();
  });

  it('手势中途被暂停时树会还原', async () => {
    const driver = await mountDriver();
    emitFrame({ rawOpenness: 1 });
    expect(live.explodeTarget).toBe(1);

    await driver.act(async () => {
      driver.api.stop();
    });
    expect(live.explodeTarget).toBe(0);

    await driver.unmount();
  });

  it('手势状态离开 running 时树会还原', async () => {
    const driver = await mountDriver();
    emitFrame({ rawOpenness: 1 });
    expect(live.explodeTarget).toBe(1);

    emitState('error', '摄像头断开');
    expect(live.explodeTarget).toBe(0);

    await driver.unmount();
  });

  it('组件卸载时不会把树留在散开状态', async () => {
    const driver = await mountDriver();
    emitFrame({ rawOpenness: 1 });
    expect(live.explodeTarget).toBe(1);

    await driver.unmount();
    expect(live.explodeTarget).toBe(0);
  });

  it('宽限期里的冻结帧不会让树卡在散开状态', async () => {
    const driver = await mountDriver();
    emitFrame({ rawOpenness: 1 });
    expect(live.explodeTarget).toBe(1);

    for (let i = 0; i < 40; i += 1) {
      emitFrame({ held: true, rawOpenness: 1, t: i * 33 });
      await vi.advanceTimersByTimeAsync(33);
    }
    expect(live.explodeTarget).toBe(0);

    await driver.unmount();
  });

  it('捏合住一小会儿才选中照片，放开就还原', async () => {
    const driver = await mountDriver();
    const { useScene } = await import('../../lib/store');
    live.nearestPhotoId = 'p2';

    emitFrame({ pinchActive: true, t: 0 });
    expect(useScene.getState().focusedPhoto).toBeNull();

    emitFrame({ pinchActive: true, t: MOTION.gesture.pinchHoldMs + 20 });
    expect(useScene.getState().focusedPhoto).toBe('p2');

    emitFrame({ pinchActive: false, t: MOTION.gesture.pinchHoldMs + 60 });
    expect(useScene.getState().focusedPhoto).toBeNull();

    await driver.unmount();
  });

  it('手离开画面时照片也会还原', async () => {
    const driver = await mountDriver();
    const { useScene } = await import('../../lib/store');
    live.nearestPhotoId = 'p1';

    emitFrame({ pinchActive: true, t: 0 });
    emitFrame({ pinchActive: true, t: MOTION.gesture.pinchHoldMs + 20 });
    expect(useScene.getState().focusedPhoto).toBe('p1');

    emitFrame({ present: false });
    expect(useScene.getState().focusedPhoto).toBeNull();

    await driver.unmount();
  });
});
