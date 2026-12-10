import { useRef, useState } from 'react';
import { DECOR_LIMITS } from '../lib/decor';
import { clearStoredPhotos, DEFAULT_PHOTOS, MAX_PHOTOS, readPhotoFiles, saveStoredPhotos } from '../lib/photos';
import { useScene } from '../lib/store';

/**
 * 照片面板：管理已上传的照片和相框数量。
 *
 * 之前上传是累加的，没有清除入口。这里补上：逐张删除、全部清空、重新上传。
 * 相框数量默认跟随照片数，也可以手动固定（多出来的相框留空）。
 */
export function PhotoPanel() {
  const open = useScene(state => state.photosOpen);
  const photos = useScene(state => state.photos);
  const setPhotos = useScene(state => state.setPhotos);
  const setOpen = useScene(state => state.setPhotosOpen);
  const frameCount = useScene(state => state.decor.frameCount);
  const patchDecor = useScene(state => state.patchDecor);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const persist = (next: typeof photos) => {
    setPhotos(next);
    if (next.length === 0) clearStoredPhotos();
    else saveStoredPhotos(next);
  };

  const remove = (id: string) => {
    persist(photos.filter(photo => photo.id !== id));
  };

  const clearAll = () => {
    persist([]);
  };

  const restoreDefaults = () => {
    setPhotos(DEFAULT_PHOTOS);
    clearStoredPhotos();
  };

  const onFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    try {
      const added = await readPhotoFiles(files);
      persist([...photos, ...added].slice(0, MAX_PHOTOS));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const effectiveFrames = frameCount > 0 ? frameCount : photos.length;
  const maxFrames = DECOR_LIMITS.frameCount.max;

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label="照片与相框">
      <div className="sheet-card photo-sheet">
        <button type="button" className="sheet-close" onClick={() => setOpen(false)} aria-label="关闭">
          ×
        </button>
        <h2>照片与相框</h2>
        <p className="sheet-lead">
          已上传 {photos.length} 张（上限 {MAX_PHOTOS}）。照片存在本机浏览器里，不会上传服务器。
        </p>

        {photos.length > 0 ? (
          <div className="photo-grid">
            {photos.map((photo, index) => (
              <div className="photo-cell" key={photo.id}>
                <img src={photo.url.startsWith('data:') ? photo.url : `/${photo.url}`} alt={photo.caption ?? `照片 ${index + 1}`} />
                <button type="button" className="photo-remove" onClick={() => remove(photo.id)} aria-label={`删除第 ${index + 1} 张`}>
                  ×
                </button>
                <span className="photo-index">{index + 1}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="photo-empty">还没有照片。点下方按钮上传，或恢复默认占位照片。</p>
        )}

        <label className="sheet-field photo-frames">
          <span>
            相框数量：{effectiveFrames} 个
            {frameCount > 0 ? '（手动）' : '（跟随照片数）'}
          </span>
          <input
            type="range"
            min={DECOR_LIMITS.frameCount.min}
            max={maxFrames}
            step={DECOR_LIMITS.frameCount.step}
            value={frameCount}
            onChange={event => patchDecor({ frameCount: Number(event.target.value) })}
          />
          <small className="photo-hint">
            拉到最左是「跟随照片数」。手动设置后，多于照片的相框会留空。
          </small>
        </label>

        <div className="photo-actions">
          <label className={busy ? 'photo-upload is-busy' : 'photo-upload'}>
            {busy ? '处理中…' : photos.length > 0 ? '继续添加' : '上传照片'}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              disabled={busy}
              className="visually-hidden"
              onChange={event => void onFiles(event.target.files)}
            />
          </label>
          <button type="button" onClick={clearAll} disabled={photos.length === 0}>
            清空全部
          </button>
          <button type="button" onClick={restoreDefaults} disabled={photos.length === 0}>
            恢复默认
          </button>
        </div>
      </div>
    </div>
  );
}
