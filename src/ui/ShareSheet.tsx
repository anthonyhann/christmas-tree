import { useMemo, useState } from 'react';
import { useScene } from '../lib/store';
import { encodeGiftLink } from '../lib/giftLink';

type Props = { onClose: () => void; onEditBlessing: () => void };

/**
 * 分享：把当前照片列表 + 祝福语编码进 URL hash。
 * 纯前端方案，不需要后端；照片过多时会提示先减少数量。
 */
export function ShareSheet({ onClose, onEditBlessing }: Props) {
  const photos = useScene(state => state.photos);
  const from = useScene(state => state.blessingFrom);
  const to = useScene(state => state.blessingTo);
  const message = useScene(state => state.blessingMessage);
  const decor = useScene(state => state.decor);
  const [copied, setCopied] = useState(false);

  const link = useMemo(
    () => encodeGiftLink({ from, to, message, photos: photos.map(photo => photo.url), decor }),
    [from, to, message, photos, decor],
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label="分享这份礼物">
      <div className="sheet-card">
        <button type="button" className="sheet-close" onClick={onClose} aria-label="关闭">
          ×
        </button>
        <h2>把这份礼物发出去</h2>
        <p className="sheet-lead">链接里带着你的照片和祝福，对方打开就能看到这棵树。</p>
        <div className="blessing-preview">
          <span className="blessing-preview-label">对方会看到</span>
          <p className="blessing-preview-title">
            {to ? `${to}，` : ''}
            {from ? `${from} 送了你这份礼物` : '有人给你准备了一份礼物'}
          </p>
          <p className="blessing-preview-body">{message}</p>
        </div>
        <button type="button" className="ghost blessing-edit" onClick={onEditBlessing}>
          修改祝福语
        </button>
        <div className="sheet-link">
          <input readOnly value={link} onFocus={event => event.currentTarget.select()} />
          <button type="button" onClick={() => void copy()}>
            {copied ? '已复制' : '复制'}
          </button>
        </div>
        <p className="sheet-note">
          链接里带着你的布置、祝福和前 {Math.min(photos.length, 12)} 张照片（共 {photos.length} 张）。
          照片过多时链接会变长，可以先在照片面板里减少数量。
        </p>
      </div>
    </div>
  );
}
