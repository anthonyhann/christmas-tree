import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { MOTION, QUALITY, type Quality } from '../lib/motion';

/**
 * 后期：Bloom 出灯串光晕，色调映射压住高光，Vignette 把视线压回树心。
 *
 * 色调映射必须放在 Bloom 之后：先让灯串溢出成光晕，再把溢出的亮度压回可显示范围，
 * 否则灯串会硬截断成一片死白。
 */
export function Effects({ quality }: { quality: Quality }) {
  if (!QUALITY[quality].bloom) {
    return (
      <EffectComposer multisampling={0}>
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <Vignette offset={0.28} darkness={MOTION.post.vignette} />
      </EffectComposer>
    );
  }
  return (
    <EffectComposer multisampling={0}>
      <Bloom
        intensity={MOTION.post.bloomIntensity}
        luminanceThreshold={MOTION.post.bloomThreshold}
        luminanceSmoothing={MOTION.post.bloomSmoothing}
        mipmapBlur
      />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.28} darkness={MOTION.post.vignette} />
    </EffectComposer>
  );
}
