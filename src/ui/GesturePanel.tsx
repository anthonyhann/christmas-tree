import { getExplodeIntent, setExplodeIntent, useScene } from '../lib/store';

type Props = {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  onToggle: () => void;
};

/** 右下角：摄像头预览 + 手势提示 + 手动散开/聚合按钮 */
export function GesturePanel({ videoRef, onToggle }: Props) {
  const gesture = useScene(state => state.gesture);
  const detail = useScene(state => state.gestureDetail);
  const exploded = useScene(state => state.exploded);

  return (
    <aside className="gesture" aria-label="手势控制">
      <div className={gesture === 'on' ? 'gesture-cam on' : 'gesture-cam'}>
        <video ref={videoRef} playsInline muted />
        {gesture !== 'on' && (
          <button type="button" className="gesture-start" onClick={onToggle}>
            {gesture === 'starting' ? '正在启动…' : '开启手势'}
          </button>
        )}
      </div>
      <p className="gesture-hint">
        {gesture === 'on' && '张开手掌散开 · 握拳聚合 · 捏合看照片'}
        {gesture === 'off' && '也可以用鼠标：拖动旋转，滚轮缩放'}
        {gesture === 'starting' && '请允许摄像头权限，模型在本机运行'}
        {gesture === 'error' && `手势不可用：${detail || '已回退到鼠标'}`}
      </p>
      <button type="button" className="gesture-toggle" onClick={onToggle}>
        {gesture === 'on' ? '暂停手势' : '启用摄像头'}
      </button>
      <button
        type="button"
        className="gesture-toggle primary"
        onClick={() => {
          setExplodeIntent('toggle', getExplodeIntent('toggle') > 0 ? 0 : 1);
        }}
      >
        {exploded ? '聚合' : '散开'}
      </button>
    </aside>
  );
}
