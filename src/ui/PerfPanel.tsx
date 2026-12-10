import { useEffect, useState } from 'react';
import { useScene } from '../lib/store';

/** 性能 HUD：帧率 + 画质档位，和视频右上角那排数字同构 */
export function PerfPanel() {
  const show = useScene(state => state.showHud);
  const quality = useScene(state => state.quality);
  const [fps, setFps] = useState(0);

  useEffect(() => {
    if (!show) return;
    let frame = 0;
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      frame += 1;
      if (now - last >= 500) {
        setFps(Math.round((frame * 1000) / (now - last)));
        frame = 0;
        last = now;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [show]);

  if (!show) return null;
  return <div className="perf">FPS {fps} · 画质 {quality}</div>;
}
