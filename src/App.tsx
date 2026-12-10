import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Stage } from './scene/Stage';
import { Hud } from './ui/Hud';
import { Toolbar } from './ui/Toolbar';
import { GesturePanel } from './ui/GesturePanel';
import { ShareSheet } from './ui/ShareSheet';
import { BlessingCard, loadStoredBlessing } from './ui/BlessingCard';
import { DecorPanel } from './ui/DecorPanel';
import { PureHint, PureOverlay } from './ui/PureOverlay';
import { PureToggle } from './ui/PureToggle';
import { PhotoPanel } from './ui/PhotoPanel';
import { Intro } from './ui/Intro';
import { PerfPanel } from './ui/PerfPanel';
import { PhotoCaption } from './ui/PhotoCaption';
import { HandCursor } from './ui/HandCursor';
import { useHoldToBloom } from './ui/useHoldToBloom';
import { useGestureDriver } from './ui/useGestureDriver';
import { DEFAULT_PHOTOS, loadStoredPhotos } from './lib/photos';
import { getMusicPlayer } from './lib/audio/music';
import { getExplodeIntent, live, setExplodeIntent, useScene } from './lib/store';
import { decodeGiftLink } from './lib/giftLink';

/** 应用外壳：3D 舞台 + DOM UI + 手势/音乐/分享的粘合层 */
export function App() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const stage = useScene(state => state.stage);
  const shareOpen = useScene(state => state.shareOpen);
  const setShareOpen = useScene(state => state.setShareOpen);
  const setPhotos = useScene(state => state.setPhotos);
  const setBlessing = useScene(state => state.setBlessing);
  const setMusicPlaying = useScene(state => state.setMusicPlaying);
  const gesture = useScene(state => state.gesture);
  const pure = useScene(state => state.pure);
  const [musicPlaying, setPlaying] = useState(false);
  const { start, stop } = useGestureDriver(videoRef);
  useHoldToBloom(stage === 'scene');
  const gift = useMemo(() => decodeGiftLink(location.hash), []);

  useEffect(() => {
    const stored = loadStoredPhotos();
    if (gift && gift.photos.length > 0) {
      setPhotos(gift.photos.map((url, index) => ({ id: `g${index}`, url })));
    } else {
      setPhotos(stored.length > 0 ? stored : DEFAULT_PHOTOS);
    }
  }, [gift, setPhotos]);

  useEffect(() => {
    const fallback = '愿今夜的光，都落在你身上。';
    if (gift && (gift.from.length > 0 || gift.to.length > 0 || gift.message.length > 0)) {
      setBlessing(gift.from, gift.to, gift.message || fallback);
      return;
    }
    const stored = loadStoredBlessing();
    if (stored.from.length > 0 || stored.to.length > 0 || stored.message.length > 0) {
      setBlessing(stored.from, stored.to, stored.message || fallback);
    }
  }, [gift, setBlessing]);

  useEffect(() => {
    const player = getMusicPlayer();
    const off = player.onChange(status => {
      const playing = status === 'playing';
      setPlaying(playing);
      setMusicPlaying(playing);
    });
    return off;
  }, [setMusicPlaying]);

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      live.pointerX = event.clientX / window.innerWidth;
      live.pointerY = event.clientY / window.innerHeight;
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        const state = useScene.getState();
        if (state.pure) {
          state.setPure(false);
          return;
        }
        state.setShareOpen(false);
        state.setBlessingOpen(false);
        state.setDecorOpen(false);
        return;
      }
      if (event.code === 'Space') {
        event.preventDefault();
        setExplodeIntent('toggle', getExplodeIntent('toggle') > 0 ? 0 : 1);
      }
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('keydown', onKey);
    };
  }, [setShareOpen]);

  const toggleMusic = useCallback(() => {
    void getMusicPlayer().toggle();
  }, []);

  const toggleGesture = useCallback(() => {
    if (gesture === 'on' || gesture === 'starting') stop();
    else start();
  }, [gesture, start, stop]);

  return (
    <div className={pure ? 'app is-pure' : 'app'}>
      <Stage />
      {stage === 'intro' && (
        <Intro
          onOpen={() => {
            void getMusicPlayer().play();
          }}
        />
      )}
      <PureOverlay />
      <PureHint />
      <PureToggle />
      {!pure && (
        <>
          <Hud />
          <Toolbar onToggleMusic={toggleMusic} onToggleGesture={toggleGesture} musicPlaying={musicPlaying} />
          <GesturePanel videoRef={videoRef} onToggle={toggleGesture} />
          <PerfPanel />
          <PhotoCaption />
          <HandCursor />
          <DecorPanel />
        </>
      )}
      {!pure && shareOpen && (
        <ShareSheet
          onClose={() => setShareOpen(false)}
          onEditBlessing={() => {
            setShareOpen(false);
            useScene.getState().setBlessingOpen(true);
          }}
        />
      )}
      {!pure && <BlessingCard />}
      {!pure && <PhotoPanel />}
    </div>
  );
}
