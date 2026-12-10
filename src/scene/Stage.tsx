import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { MOTION, QUALITY } from '../lib/motion';
import { SCENE_THEMES } from '../lib/decor';
import { useScene } from '../lib/store';
import { Aurora } from './Aurora';
import { Sky } from './Sky';
import { Mountains } from './Mountains';
import { Moon } from './Moon';
import { Tree } from './Tree';
import { CameraRig } from './CameraRig';
import { Director } from './Director';
import { Effects } from './Effects';
import { SceneEnvironment } from './SceneEnvironment';

/** 3D 舞台：Canvas + 所有场景层 + 后期 */
export function Stage() {
  const quality = useScene(state => state.quality);
  const decor = useScene(state => state.decor);
  const theme = SCENE_THEMES[decor.theme];
  const snowCount = Math.floor(MOTION.tree.snowCount * QUALITY[quality].snowScale * decor.snow);

  return (
    <Canvas
      className="stage"
      dpr={[1, QUALITY[quality].dpr]}
      gl={{ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }}
      camera={{ fov: MOTION.camera.fov, near: 0.1, far: 120, position: [0, 3, 10.4] }}
    >
      <color attach="background" args={[theme.night]} />
      <fog attach="fog" args={[theme.fog, 30, 90]} />
      <SceneEnvironment intensity={0.4} />
      <Director />
      <CameraRig />
      <Aurora />
      <Moon />
      <Sky snowCount={snowCount} />
      <Mountains />
      <Suspense fallback={null}>
        <Tree />
      </Suspense>
      <Effects quality={quality} />
    </Canvas>
  );
}
