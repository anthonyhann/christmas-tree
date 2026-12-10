import { useEffect } from 'react';
import { setExplodeIntent } from '../lib/store';

/** 按住多久后开始散开，短于这个时间算点击/拖动，不触发 */
const HOLD_DELAY_MS = 170;

/** 按住期间移动超过这个距离就认为是拖动旋转，取消散开 */
const DRAG_CANCEL_PX = 14;

/**
 * 星光绽放：按住画面让树散开，松手后回到树上。
 *
 * 画布同时挂着 OrbitControls（拖动旋转），所以这里要区分“按住不动”和“拖动”：
 * 只有按住超过阈值且几乎没移动才算绽放，一旦移动明显就取消。
 */
export function useHoldToBloom(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;

    let timer: number | undefined;
    let startX = 0;
    let startY = 0;
    let pointerId = -1;
    let blooming = false;

    const cancel = () => {
      if (timer !== undefined) {
        window.clearTimeout(timer);
        timer = undefined;
      }
      if (blooming) {
        blooming = false;
        setExplodeIntent('hold', 0);
      }
      pointerId = -1;
    };

    const onDown = (event: PointerEvent) => {
      if (event.button !== 0 && event.pointerType === 'mouse') return;
      const target = event.target;
      if (!(target instanceof HTMLCanvasElement)) return;
      if (pointerId !== -1) return;

      pointerId = event.pointerId;
      startX = event.clientX;
      startY = event.clientY;
      timer = window.setTimeout(() => {
        timer = undefined;
        blooming = true;
        setExplodeIntent('hold', 1);
      }, HOLD_DELAY_MS);
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerId !== pointerId || blooming) return;
      const moved = Math.hypot(event.clientX - startX, event.clientY - startY);
      if (moved > DRAG_CANCEL_PX) {
        if (timer !== undefined) {
          window.clearTimeout(timer);
          timer = undefined;
        }
        pointerId = -1;
      }
    };

    const onUp = (event: PointerEvent) => {
      if (event.pointerId !== pointerId) return;
      cancel();
    };

    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('blur', cancel);

    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('blur', cancel);
      cancel();
    };
  }, [enabled]);
}
