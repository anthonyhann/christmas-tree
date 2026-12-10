import { useScene } from '../lib/store';

/** 右上角的小眼睛：进入纯净模式，只留树和祝福语 */
export function PureToggle() {
  const pure = useScene(state => state.pure);
  const setPure = useScene(state => state.setPure);

  if (pure) return null;

  return (
    <button
      type="button"
      className="pure-toggle"
      onClick={() => setPure(true)}
      aria-label="开启纯净模式"
      title="纯净模式：只展示树和祝福语（Esc 退出）"
    >
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    </button>
  );
}
