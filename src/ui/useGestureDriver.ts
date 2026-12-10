import { useCallback, useEffect, useRef } from 'react';
import { createGestureController } from '../lib/gesture/gestureEngine';
import type { GestureController } from '../lib/gesture/types';
import { MOTION } from '../lib/motion';
import { live, setExplodeIntent, useScene } from '../lib/store';

/**
 * 手势不再驱动场景时，等待多久后强制把树收回原位。
 * 引擎在手离开后只补发一帧“丢失”帧，页面切后台时那一帧可能丢失，所以需要一个
 * 不依赖帧到达的兜底。
 *
 * 这个值必须小于引擎的丢失宽限期（700ms），否则冻结帧期间看门狗永远不会触发。
 */
const GATHER_FALLBACK_MS = 620;

/**
 * 把手势帧翻译成场景意图：
 * 张开 → 散开，握拳 → 聚合，捏合 → 选中手边最近的照片。
 * 阈值带滞回，所以手在中间位置时树不会来回抖动。
 */
export function useGestureDriver(videoRef: React.RefObject<HTMLVideoElement | null>) {
  const controller = useRef<GestureController | null>(null);
  const setGesture = useScene(state => state.setGesture);
  const setFocused = useScene(state => state.setFocusedPhoto);
  const explodedRef = useRef(false);
  const pinchSince = useRef<number | null>(null);
  const pickedRef = useRef(false);
  const watchdog = useRef<number | undefined>(undefined);

  /** 收手：清掉手势意图，让树和照片都回到原位 */
  const gather = useCallback(() => {
    explodedRef.current = false;
    pinchSince.current = null;
    live.handPresent = false;
    live.pinchActive = false;
    setExplodeIntent('gesture', 0);
    useScene.getState().setFocusedPhoto(null);
    if (watchdog.current !== undefined) {
      window.clearTimeout(watchdog.current);
      watchdog.current = undefined;
    }
  }, []);

  /** 只有真实检测帧才续期；宽限期里的冻结帧不续期，否则手离开后永远不收手 */
  const armWatchdog = useCallback(() => {
    if (watchdog.current !== undefined) {
      window.clearTimeout(watchdog.current);
    }
    watchdog.current = window.setTimeout(gather, GATHER_FALLBACK_MS);
  }, [gather]);

  useEffect(() => {
    const instance = createGestureController({ targetHz: 30, smoothing: 0.6 });
    controller.current = instance;

    const offState = instance.onState((state, detail) => {
      if (state === 'running') setGesture('on');
      else if (state === 'idle') setGesture('off');
      else if (state === 'requesting') setGesture('starting');
      else setGesture('error', detail ?? state);
      if (state !== 'running') {
        gather();
        setFocused(null);
      }
    });

    const offFrame = instance.onFrame(frame => {
      live.handPresent = frame.present;
      live.pinchActive = frame.pinchActive;

      if (!frame.present) {
        gather();
        return;
      }
      if (frame.held) {
        return;
      }
      armWatchdog();

      live.handX = frame.x;
      live.handY = frame.y;
      live.cursorX = frame.cursorX;
      live.cursorY = frame.cursorY;
      const open = frame.rawOpenness;
      if (!explodedRef.current && open > MOTION.gesture.openOn) {
        explodedRef.current = true;
        setExplodeIntent('gesture', 1);
      } else if (explodedRef.current && open < MOTION.gesture.openOff) {
        explodedRef.current = false;
        setExplodeIntent('gesture', 0);
      }

      if (frame.pinchActive) {
        if (pinchSince.current === null) {
          pinchSince.current = frame.t;
          pickedRef.current = false;
        }
        const heldLongEnough = frame.t - pinchSince.current >= MOTION.gesture.pinchHoldMs;
        if (heldLongEnough && !pickedRef.current) {
          pickedRef.current = true;
          const { photos } = useScene.getState();
          if (photos.length > 0 && live.nearestPhotoId !== null) {
            setFocused(live.nearestPhotoId);
          }
        }
      } else {
        pinchSince.current = null;
        pickedRef.current = false;
        setFocused(null);
      }
    });

    return () => {
      offFrame();
      offState();
      instance.stop();
      gather();
      controller.current = null;
    };
  }, [armWatchdog, gather, setFocused, setGesture]);

  const start = () => {
    const video = videoRef.current;
    if (!video || !controller.current) return;
    void controller.current.start(video);
  };

  const stop = () => {
    controller.current?.stop();
    gather();
    setFocused(null);
  };

  return { start, stop };
}
