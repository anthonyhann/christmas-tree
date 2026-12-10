import { useScene } from '../lib/store';

type Props = { onOpen: () => void };

/** 开场：像拆礼物一样先看到一句留言，再进入场景 */
export function Intro({ onOpen }: Props) {
  const setStage = useScene(state => state.setStage);
  const from = useScene(state => state.blessingFrom);
  const to = useScene(state => state.blessingTo);
  const message = useScene(state => state.blessingMessage);
  return (
    <div className="intro">
      <div className="intro-card">
        <p className="intro-kicker">
          {from ? `${from} 送了你这份礼物` : '有人给你准备了一份礼物'}
        </p>
        <h1>{to || 'Aurora Noël'}</h1>
        <p className="intro-lead">{message || '在雪山与极光下的一棵圣诞树。找个安静的时候，慢慢打开。'}</p>
        <button
          type="button"
          className="intro-open"
          onClick={() => {
            onOpen();
            setStage('scene');
          }}
        >
          拆开礼物
        </button>
        <p className="intro-note">建议打开声音 · 支持摄像头手势与鼠标操作</p>
      </div>
    </div>
  );
}
