import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * 程序化环境光：用 PMREM 把一个只有几盏面光的空场景烘焙成环境贴图。
 *
 * 这是礼盒和彩球显得「真」的关键：金属度和清漆层需要环境里真的有东西可反射，
 * 否则高金属度材质只会发黑。烘焙一次后贴到 scene.environment，之后每帧零开销。
 */
export function SceneEnvironment({ intensity = 0.4 }: { intensity?: number }) {
  const gl = useThree(state => state.gl);
  const scene = useThree(state => state.scene);

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const bakeScene = new THREE.Scene();

    const addPanel = (color: string, strength: number, position: [number, number, number], scale: [number, number]) => {
      const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength), side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(scale[0], scale[1]), material);
      mesh.position.set(...position);
      mesh.lookAt(0, 0, 0);
      bakeScene.add(mesh);
    };

    addPanel('#b0e2f4', 1.2, [-8, 6, -6], [10, 10]);
    addPanel('#ffe1a6', 1.9, [6, 5, 9], [12, 12]);
    addPanel('#69cba3', 0.8, [-6, 3, 7], [8, 8]);
    addPanel('#2b3440', 0.35, [0, -9, 0], [24, 24]);

    const target = pmrem.fromScene(bakeScene, 0.032);
    scene.environment = target.texture;
    scene.environmentIntensity = intensity;

    return () => {
      scene.environment = null;
      target.dispose();
      pmrem.dispose();
      bakeScene.traverse(object => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          if (object.material instanceof THREE.Material) object.material.dispose();
        }
      });
    };
  }, [gl, scene, intensity]);

  return null;
}
