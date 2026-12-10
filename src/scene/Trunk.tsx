import { PALETTE } from '../lib/motion';

type Props = { position: [number, number, number] };

/** 树干：散开时留在原地，和星顶一起构成“树还在”的骨架 */
export function Trunk({ position }: Props) {
  return (
    <mesh position={position}>
      <cylinderGeometry args={[0.16, 0.22, 1, 12]} />
      <meshStandardMaterial color="#3b2a1e" roughness={0.8} emissive={PALETTE.ember} emissiveIntensity={0.05} />
    </mesh>
  );
}
