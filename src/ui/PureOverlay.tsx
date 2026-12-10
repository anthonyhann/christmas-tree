import { useScene } from '../lib/store';

/**
 * 纯净模式的祝福语：只留树和这一行字。
 *
 * 居中放在画面上方，衬线字体加一点暖色渐变，和极光背景形成对比。
 * 按 Esc 退出纯净模式。
 */
export function PureOverlay() {
  const pure = useScene(state => state.pure);
  const from = useScene(state => state.blessingFrom);
  const to = useScene(state => state.blessingTo);
  const message = useScene(state => state.blessingMessage);

  if (!pure) return null;

  return (
    <div className="pure-overlay" role="status" aria-live="polite">
      {(to || from) && <p className="pure-from">{to ? `致 ${to}` : from}</p>}
      <p className="pure-message">{message || '愿今夜的光，都落在你身上。'}</p>
      <span className="pure-rule" aria-hidden="true">
        ✦
      </span>
    </div>
  );
}

/** 纯净模式底部的退出提示 */
export function PureHint() {
  const pure = useScene(state => state.pure);
  if (!pure) return null;
  return <p className="pure-hint">按 Esc 退出纯净模式</p>;
}
