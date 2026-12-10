import { useScene } from '../lib/store';
import type { Quality } from '../lib/motion';

type Props = {
  onToggleMusic: () => void;
  onToggleGesture: () => void;
  musicPlaying: boolean;
};

/** 左侧竖排工具栏：手势、照片、音乐、画质、性能、分享 */
export function Toolbar({ onToggleMusic, onToggleGesture, musicPlaying }: Props) {
  const quality = useScene(state => state.quality);
  const setQuality = useScene(state => state.setQuality);
  const gesture = useScene(state => state.gesture);
  const setShareOpen = useScene(state => state.setShareOpen);
  const setBlessingOpen = useScene(state => state.setBlessingOpen);
  const decorOpen = useScene(state => state.decorOpen);
  const setDecorOpen = useScene(state => state.setDecorOpen);
  const setPhotosOpen = useScene(state => state.setPhotosOpen);
  const toggleHud = useScene(state => state.toggleHud);

  const cycleQuality = () => {
    const order: Quality[] = ['high', 'medium', 'low'];
    setQuality(order[(order.indexOf(quality) + 1) % order.length]);
  };

  const gestureLabel = gesture === 'on' ? '手势开' : gesture === 'starting' ? '启动中' : '手势';

  return (
    <nav className="toolbar" aria-label="场景控制">
      <button type="button" onClick={onToggleGesture} title="摄像头手势">
        <span aria-hidden="true">✋</span>
        <small>{gestureLabel}</small>
      </button>
      <button type="button" onClick={() => setPhotosOpen(true)} title="照片与相框">
        <span aria-hidden="true">🖼</span>
        <small>照片</small>
      </button>
      <button type="button" onClick={onToggleMusic} title="背景音乐">
        <span aria-hidden="true">{musicPlaying ? '🔊' : '🔈'}</span>
        <small>音乐</small>
      </button>
      <button type="button" onClick={cycleQuality} title="画质">
        <span aria-hidden="true">✨</span>
        <small>{quality === 'high' ? '高' : quality === 'medium' ? '中' : '低'}</small>
      </button>
      <button type="button" onClick={toggleHud} title="性能信息">
        <span aria-hidden="true">📈</span>
        <small>性能</small>
      </button>
      <button type="button" onClick={() => setDecorOpen(!decorOpen)} title="布置圣诞树">
        <span aria-hidden="true">🎄</span>
        <small>{decorOpen ? '收起' : '布置'}</small>
      </button>
      <button type="button" onClick={() => setBlessingOpen(true)} title="定制祝福语">
        <span aria-hidden="true">👁</span>
        <small>祝福</small>
      </button>
      <button type="button" onClick={() => setShareOpen(true)} title="分享">
        <span aria-hidden="true">🎁</span>
        <small>分享</small>
      </button>
    </nav>
  );
}
