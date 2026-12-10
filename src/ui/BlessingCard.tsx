import { useEffect, useState } from 'react';
import { useScene } from '../lib/store';

const STORAGE_KEY = 'aurora-noel:blessing';
const MAX_NAME = 24;
const MAX_MESSAGE = 120;

/** 一份祝福的三个字段：送礼人、被祝福人、祝福语 */
export type Blessing = { from: string; to: string; message: string };

/** 读取本机保存的祝福语，没有就返回空 */
export function loadStoredBlessing(): Blessing {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { from: '', to: '', message: '' };
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return { from: '', to: '', message: '' };
    const record = parsed as Record<string, unknown>;
    return {
      from: typeof record.from === 'string' ? record.from : '',
      to: typeof record.to === 'string' ? record.to : '',
      message: typeof record.message === 'string' ? record.message : '',
    };
  } catch {
    return { from: '', to: '', message: '' };
  }
}

/** 写入本机保存的祝福语，失败时静默忽略 */
export function saveStoredBlessing(blessing: Blessing): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(blessing));
  } catch {
    return;
  }
}

/**
 * 祝福卡：点眼睛图标打开。
 * 对标参考站的「送礼人 + 留言」卡片，收件人打开链接时先看到这张卡。
 */
export function BlessingCard() {
  const open = useScene(state => state.blessingOpen);
  const from = useScene(state => state.blessingFrom);
  const to = useScene(state => state.blessingTo);
  const message = useScene(state => state.blessingMessage);
  const setOpen = useScene(state => state.setBlessingOpen);
  const setBlessing = useScene(state => state.setBlessing);
  const [draftFrom, setDraftFrom] = useState(from);
  const [draftTo, setDraftTo] = useState(to);
  const [draftMessage, setDraftMessage] = useState(message);

  useEffect(() => {
    if (open) {
      setDraftFrom(from);
      setDraftTo(to);
      setDraftMessage(message);
    }
  }, [open, from, to, message]);

  if (!open) return null;

  const save = () => {
    const nextFrom = draftFrom.trim().slice(0, MAX_NAME);
    const nextTo = draftTo.trim().slice(0, MAX_NAME);
    const nextMessage = draftMessage.trim().slice(0, MAX_MESSAGE) || '愿今夜的光，都落在你身上。';
    setBlessing(nextFrom, nextTo, nextMessage);
    saveStoredBlessing({ from: nextFrom, to: nextTo, message: nextMessage });
    setOpen(false);
  };

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label="定制祝福语">
      <div className="sheet-card blessing">
        <button type="button" className="sheet-close" onClick={() => setOpen(false)} aria-label="关闭">
          ×
        </button>
        <h2>写一句祝福</h2>
        <p className="sheet-lead">对方打开链接时，会先看到这张卡片，再拆开这棵树。</p>
        <label className="sheet-field">
          <span>你的名字（送礼人）</span>
          <input
            value={draftFrom}
            onChange={event => setDraftFrom(event.target.value)}
            placeholder="例如：小林"
            maxLength={MAX_NAME}
          />
        </label>
        <label className="sheet-field">
          <span>送给谁（被祝福的人）</span>
          <input
            value={draftTo}
            onChange={event => setDraftTo(event.target.value)}
            placeholder="例如：小美"
            maxLength={MAX_NAME}
          />
        </label>
        <label className="sheet-field">
          <span>祝福语</span>
          <textarea
            value={draftMessage}
            onChange={event => setDraftMessage(event.target.value)}
            rows={4}
            maxLength={MAX_MESSAGE}
            placeholder="用我们的照片给你做了这份礼物，找个安静的时候慢慢打开吧。"
          />
        </label>
        <div className="blessing-preview">
          <span className="blessing-preview-label">预览</span>
          <p className="blessing-preview-title">
            {draftTo.trim() ? `${draftTo.trim()}，` : ''}
            {draftFrom.trim() ? `${draftFrom.trim()} 送了你这份礼物` : '有人给你准备了一份礼物'}
          </p>
          <p className="blessing-preview-body">{draftMessage.trim() || '愿今夜的光，都落在你身上。'}</p>
        </div>
        <div className="blessing-actions">
          <button type="button" className="ghost" onClick={() => setOpen(false)}>
            取消
          </button>
          <button type="button" className="primary" onClick={save}>
            保存祝福
          </button>
        </div>
      </div>
    </div>
  );
}
