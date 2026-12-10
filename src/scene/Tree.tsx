import { useMemo } from 'react';
import { PALETTE } from '../lib/motion';
import { SCENE_THEMES } from '../lib/decor';
import { useScene } from '../lib/store';
import { useTreeLayout } from './useTreeLayout';
import { Needles } from './Needles';
import { Lights } from './Lights';
import { Ornaments } from './Ornaments';
import { Gifts } from './Gifts';
import { Star } from './Star';
import { Trunk } from './Trunk';
import { PhotoFrames } from './PhotoFrames';
import { DecorDrag } from './DecorDrag';
import { SolidCore } from './SolidCore';

/** 整棵树：粒子针叶 + 灯串 + 彩球 + 礼盒 + 相框 + 星顶 + 树干 */
export function Tree() {
  const layout = useTreeLayout();
  const quality = useScene(state => state.quality);
  const photos = useScene(state => state.photos);
  const decor = useScene(state => state.decor);
  const theme = SCENE_THEMES[decor.theme];
  /**
   * 相框数量：frameCount 为 0 时跟随照片数；显式设置时按设置值，
   * 但不超过槽位上限。相框多于照片时，多出来的用占位图。
   */
  const frameCount = useMemo(() => {
    const wanted = decor.frameCount > 0 ? decor.frameCount : photos.length;
    return Math.min(Math.max(wanted, 0), layout.frames.length);
  }, [decor.frameCount, layout.frames.length, photos.length]);
  const frames = useMemo(() => layout.frames.slice(0, frameCount), [layout, frameCount]);
  const dragGroups = useMemo(
    () => [
      { kind: 'ornament' as const, homes: layout.ornaments.map(slot => slot.home) },
      { kind: 'gift' as const, homes: layout.gifts.map(slot => slot.home) },
      { kind: 'frame' as const, homes: layout.frames.map(slot => slot.home) },
    ],
    [layout],
  );
  return (
    <group>
      <SolidCore />
      <Needles slots={layout.needles} quality={quality} />
      <Lights slots={layout.lights} />
      <Ornaments slots={layout.ornaments} />
      <Gifts slots={layout.gifts} />
      <Star position={layout.starHome} />
      <Trunk position={layout.trunkHome} />
      <PhotoFrames slots={frames} photos={photos} />
      <DecorDrag groups={dragGroups} />
      <ambientLight intensity={0.5} color="#9bb8e8" />
      <directionalLight position={[5, 9, 8]} intensity={2.2} color={theme.keyLight} />
      <directionalLight position={[-7, 5, -5]} intensity={0.9} color={theme.fillLight} />
      <pointLight position={[0, 1.4, 1.6]} intensity={22} distance={10} decay={2} color={PALETTE.warm} />
      <pointLight position={[-2.4, 0.8, 2.4]} intensity={10} distance={7} decay={2} color="#ffd9a8" />
      <pointLight position={[2.4, 0.8, 2.2]} intensity={10} distance={7} decay={2} color="#ffd9a8" />
    </group>
  );
}
