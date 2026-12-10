import { useScene } from '../lib/store';

/** 照片被拉到镜头前时显示的标题条 */
export function PhotoCaption() {
  const focused = useScene(state => state.focusedPhoto);
  const photos = useScene(state => state.photos);
  const setFocused = useScene(state => state.setFocusedPhoto);
  const photo = photos.find(item => item.id === focused);
  if (!photo) return null;

  return (
    <div className="caption">
      <span>{photo.caption ?? '这一刻'}</span>
      <button type="button" onClick={() => setFocused(null)}>
        放回树上
      </button>
    </div>
  );
}
