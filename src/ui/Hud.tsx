import { useEffect, useState } from 'react';
import { useScene } from '../lib/store';

/** 倒计时到当年 12 月 25 日 0 点，过了圣诞就指向下一年 */
function useCountdown() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const date = new Date(now);
  let year = date.getFullYear();
  let target = new Date(year, 11, 25, 0, 0, 0).getTime();
  if (now > target) {
    year += 1;
    target = new Date(year, 11, 25, 0, 0, 0).getTime();
  }
  const diff = Math.max(0, target - now);
  return {
    days: Math.floor(diff / 86400000),
    hours: Math.floor((diff % 86400000) / 3600000),
    minutes: Math.floor((diff % 3600000) / 60000),
    seconds: Math.floor((diff % 60000) / 1000),
  };
}

/** 左上角：标题、祝福语、圣诞倒计时 */
export function Hud() {
  const { days, hours, minutes, seconds } = useCountdown();
  const exploded = useScene(state => state.exploded);
  const quality = useScene(state => state.quality);
  const message = useScene(state => state.blessingMessage);
  const from = useScene(state => state.blessingFrom);
  const to = useScene(state => state.blessingTo);
  const cells: [number, string][] = [
    [days, '天'],
    [hours, '时'],
    [minutes, '分'],
    [seconds, '秒'],
  ];

  return (
    <header className="hud">
      <div className="hud-brand">
        <span className="hud-snow" aria-hidden="true">
          ❄
        </span>
        {to ? `致 ${to}` : 'Aurora Noël'}
      </div>
      <h1 className="hud-title">Merry Christmas</h1>
      <p className="hud-sub">
        {from ? `${from}：` : ''}
        {message || '愿今夜的光，都落在你身上。'}
      </p>
      <div className="hud-countdown" aria-label="距离圣诞的倒计时">
        <span className="hud-countdown-label">距离圣诞节</span>
        <div className="hud-countdown-grid">
          {cells.map(([value, unit]) => (
            <div className="hud-cell" key={unit}>
              <strong>{String(value).padStart(2, '0')}</strong>
              <small>{unit}</small>
            </div>
          ))}
        </div>
      </div>
      <div className="hud-state">
        <span className={exploded ? 'dot dot-on' : 'dot'} />
        {exploded ? '已散开' : '圣诞树'} · {quality === 'low' ? '静待星光' : '实时渲染'}
      </div>
    </header>
  );
}
