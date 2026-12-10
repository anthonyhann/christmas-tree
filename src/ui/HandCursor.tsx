import { useEffect, useRef } from 'react';
import { live, useScene } from '../lib/store';

/**
 * 手部光标：食指指尖在屏幕上的投影。
 * 用 rAF 直接写 transform，不走 React state，所以不会每帧重渲染。
 */
export function HandCursor() {
  const ref = useRef<HTMLDivElement>(null);
  const gesture = useScene(state => state.gesture);

  useEffect(() => {
    if (gesture !== 'on') return;
    let raf = 0;
    const tick = () => {
      const node = ref.current;
      if (node) {
        const x = live.cursorX * window.innerWidth;
        const y = live.cursorY * window.innerHeight;
        node.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        node.dataset.state = !live.handPresent ? 'gone' : live.pinchActive ? 'pinch' : 'open';
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [gesture]);

  if (gesture !== 'on') return null;
  return <div ref={ref} className="hand-cursor" data-state="gone" aria-hidden="true" />;
}
