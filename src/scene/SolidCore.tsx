import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { MOTION, QUALITY } from '../lib/motion';
import { mulberry32 } from '../lib/random';
import { useScene } from '../lib/store';

/** 每根枝条上的针叶数 */
const NEEDLES_PER_BRANCH = 35;
/** 黄金角，让叶片绕针叶均匀展开 */
const GOLDEN_ANGLE = 2.399963;
const BRANCH_COLOR = '#433327';
const NEEDLE_COLORS = ['#0e2c22', '#1b4230', '#225037', '#112a20', '#2b5d40', '#174a32', '#3f7358'];
const TIP_COLORS = ['#8fa377', '#c9bd8e', '#f2e4bd'];
const UP = new THREE.Vector3(0, 1, 0);

/**
 * 实体树芯：分层枝桠 + 密布针叶。
 *
 * 结构对标参考站：23 层枝桠，每根枝条沿一条下垂曲线分成四段渐细的锥体；
 * 每根枝条上 35 根针叶，每根针叶上 15 片三角叶按黄金角螺旋排布。
 * 叶片根部压暗、末端随机提亮，约两成针叶用浅色末端做受光感，
 * 所以看上去是「一根根松针」而不是一堆三角形。
 * 几何只建一次，散开时整棵树芯淡出，把空间让给粒子。
 */
export function SolidCore() {
  const treeBody = useScene(state => state.decor.treeBody);
  const quality = useScene(state => state.quality);
  const layers = QUALITY[quality].solidLayers;
  const leavesPerNeedle = QUALITY[quality].solidLeaves;

  const { needleGeometry, branchGeometry } = useMemo(() => {
    const rand = mulberry32(5479);
    const { height, radius } = MOTION.tree;
    const base = 0.42;
    const palette = NEEDLE_COLORS.map(hex => new THREE.Color(hex));
    const tips = TIP_COLORS.map(hex => new THREE.Color(hex));
    const branchSegment = new THREE.CylinderGeometry(0.61, 1, 1, 5, 1).toNonIndexed();
    const positions: number[] = [];
    const colors: number[] = [];
    const branchPositions: number[] = [];
    const branchNormals: number[] = [];

    const dummy = new THREE.Object3D();
    const dir = new THREE.Vector3();
    const start = new THREE.Vector3();
    const end = new THREE.Vector3();
    const mid = new THREE.Vector3();
    const point = new THREE.Vector3();
    const leafBase = new THREE.Vector3();
    const attribute = new THREE.Vector3();
    const widthBoost = Math.sqrt(15 / leavesPerNeedle);

    for (let layer = 0; layer < layers; layer += 1) {
      const h = 0.055 + (layer / (layers - 1)) * 0.917;
      const branchCount = Math.round(17 - h * 9);
      const layerRadius = radius * Math.pow(1 - h, 0.9);

      for (let index = 0; index < branchCount; index += 1) {
        const angle = (index / branchCount) * Math.PI * 2 + layer * 0.83 + (rand() - 0.5) * 0.3;
        const reach = layerRadius * (0.76 + 0.3 * rand());
        const y = base + h * height + (rand() - 0.5) * 0.34;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const lift = (rand() - 0.41) * 0.41 + 0.17;
        const droop = 0.54 + reach * 0.065;

        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(cos * 0.12, y, sin * 0.12),
          new THREE.Vector3(cos * reach * 0.4, y - 0.36, sin * reach * 0.4),
          new THREE.Vector3(cos * reach * 0.76, y + lift - droop, sin * reach * 0.76),
          new THREE.Vector3(cos * reach, y + lift, sin * reach),
        ]);

        for (let segment = 0; segment < 4; segment += 1) {
          curve.getPoint(segment / 4, start);
          curve.getPoint((segment + 1) / 4, end);
          dir.subVectors(end, start);
          const length = dir.length();
          mid.copy(start).lerp(end, 0.5);
          dummy.position.copy(mid);
          dummy.quaternion.setFromUnitVectors(UP, dir.normalize());
          const thickness = (0.027 + reach * 0.011) * (1 - segment * 0.17);
          dummy.scale.set(thickness, length, thickness);
          dummy.updateMatrix();
          const piece = branchSegment.clone().applyMatrix4(dummy.matrix);
          const piecePosition = piece.getAttribute('position');
          const pieceNormal = piece.getAttribute('normal');
          for (let vertex = 0; vertex < piecePosition.count; vertex += 1) {
            attribute.fromBufferAttribute(piecePosition, vertex);
            branchPositions.push(attribute.x, attribute.y, attribute.z);
            attribute.fromBufferAttribute(pieceNormal, vertex);
            branchNormals.push(attribute.x, attribute.y, attribute.z);
          }
          piece.dispose();
        }

        for (let needle = 0; needle < NEEDLES_PER_BRANCH; needle += 1) {
          const t = 0.08 + (needle / NEEDLES_PER_BRANCH) * 0.91;
          curve.getPoint(t, point);
          const side = needle % 2 === 0 ? 1 : -1;
          const yaw = angle + side * (0.29 + rand() * 1.32);
          const spread = (0.1 + reach * 0.175) * Math.pow(1 - t, 0.45) * (0.64 + 0.61 * rand());
          const rise = 0.14 + rand() * 0.55;
          const yawCos = Math.cos(yaw);
          const yawSin = Math.sin(yaw);
          const baseColor = palette[Math.floor(rand() * palette.length)];
          const frosted = rand() < 0.22;
          const shade = 0.52 + rand() * 0.48;

          for (let leaf = 0; leaf < leavesPerNeedle; leaf += 1) {
            const along = (leaf + 0.4) / leavesPerNeedle;
            const spiral = leaf * GOLDEN_ANGLE + (rand() - 0.5) * 0.78;
            const size = (0.095 + rand() * 0.17 + reach * 0.016) * (1 - along * 0.55);
            const width = (0.012 + rand() * 0.019) * widthBoost;

            leafBase.set(
              point.x + yawCos * spread * along,
              point.y + spread * along * rise,
              point.z + yawSin * spread * along,
            );

            const outX = Math.cos(spiral) * yawSin;
            const outZ = -Math.cos(spiral) * yawCos;
            const outY = Math.sin(spiral) * 0.78 + (frosted ? -0.17 : 0.22);
            const acrossX = yawSin * width;
            const acrossZ = -yawCos * width;

            positions.push(
              leafBase.x - acrossX,
              leafBase.y - 0.007,
              leafBase.z - acrossZ,
              leafBase.x + acrossX,
              leafBase.y + 0.009,
              leafBase.z + acrossZ,
              leafBase.x + (outX + yawCos * 0.4) * size,
              leafBase.y + outY * size,
              leafBase.z + (outZ + yawSin * 0.4) * size,
            );

            const tipColor = outY > 0.31 && rand() < 0.15 && t > 0.49 ? tips[Math.floor(rand() * tips.length)] : baseColor;
            colors.push(
              baseColor.r * 0.48,
              baseColor.g * 0.48,
              baseColor.b * 0.48,
              baseColor.r * shade,
              baseColor.g * shade,
              baseColor.b * shade,
              tipColor.r * 1.15,
              tipColor.g * 1.15,
              tipColor.b * 1.15,
            );
          }
        }
      }
    }

    branchSegment.dispose();

    const needles = new THREE.BufferGeometry();
    needles.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    needles.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    needles.computeVertexNormals();

    const branches = new THREE.BufferGeometry();
    branches.setAttribute('position', new THREE.Float32BufferAttribute(branchPositions, 3));
    branches.setAttribute('normal', new THREE.Float32BufferAttribute(branchNormals, 3));

    return { needleGeometry: needles, branchGeometry: branches };
  }, [layers, leavesPerNeedle]);

  useEffect(
    () => () => {
      needleGeometry.dispose();
      branchGeometry.dispose();
    },
    [needleGeometry, branchGeometry],
  );

  const needleMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.88,
        side: THREE.DoubleSide,
        envMapIntensity: 0.72,
      }),
    [],
  );

  const branchMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: BRANCH_COLOR, roughness: 0.93 }), []);

  const group = useRef<THREE.Group>(null);

  useFrame(state => {
    const explode = state.scene.userData.explode ?? 0;
    const fade = Math.max(0, 1 - explode * 1.08);
    for (const material of [needleMaterial, branchMaterial]) {
      material.opacity = fade;
      material.transparent = explode > 0.001;
    }
    if (group.current) group.current.visible = fade > 0.01;
  });

  if (treeBody !== 'solid') return null;

  return (
    <group ref={group}>
      <mesh geometry={needleGeometry} material={needleMaterial} />
      <mesh geometry={branchGeometry} material={branchMaterial} />
    </group>
  );
}
