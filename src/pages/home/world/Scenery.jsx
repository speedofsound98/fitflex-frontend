// Scenery.jsx — the island, water, plaza, trees and the props of each way of moving
// (yoga mats, a strength rack, a pilates corner, HIIT boxes). Shapes only, no models to load.
import React, { useMemo } from 'react';
import { ISLAND_R, SPAWN, ZONES, trees } from './layout';
import { TRACK } from './race';

const GRASS = '#c5d1ad', SAND = '#e6d7b8', PAVE = '#efe7da', WATER = '#8fb3c4';
const LEAF = ['#8fae7e', '#7c9f72', '#a3bb86'], TRUNK = '#8a6a4f';

function Tree({ x, z, s, kind, i }) {
  const leaf = LEAF[i % LEAF.length];
  return (
    <group position={[x, 0, z]} scale={s}>
      <mesh position={[0, 0.6, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.2, 1.2, 6]} />
        <meshStandardMaterial color={TRUNK} roughness={1} />
      </mesh>
      {kind === 'cone' ? (
        <mesh position={[0, 2.1, 0]} castShadow>
          <coneGeometry args={[1, 2.6, 7]} />
          <meshStandardMaterial color={leaf} roughness={0.9} flatShading />
        </mesh>
      ) : (
        <mesh position={[0, 1.9, 0]} castShadow>
          <icosahedronGeometry args={[1.05, 0]} />
          <meshStandardMaterial color={leaf} roughness={0.9} flatShading />
        </mesh>
      )}
    </group>
  );
}

const Box = ({ p, s, c, r = [0, 0, 0] }) => (
  <mesh position={p} rotation={r} castShadow receiveShadow>
    <boxGeometry args={s} />
    <meshStandardMaterial color={c} roughness={0.85} />
  </mesh>
);

function Yoga() {
  const mats = ['#6f8f88', '#7e5c75', '#c2a3b8', '#9db8b1'];
  return (
    <group>
      <Box p={[0, 0.08, 0]} s={[9, 0.16, 7]} c="#d9c3a0" />
      {mats.map((c, i) => <Box key={c} p={[-3 + i * 2, 0.19, -0.5]} s={[1.1, 0.05, 3]} c={c} />)}
      <mesh position={[3.2, 0.6, 2.2]} castShadow><sphereGeometry args={[0.45, 16, 12]} /><meshStandardMaterial color="#e3ebe8" /></mesh>
    </group>
  );
}

function Strength() {
  const plate = (x) => (
    <mesh position={[x, 1.6, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
      <cylinderGeometry args={[0.42, 0.42, 0.12, 20]} /><meshStandardMaterial color="#15202b" />
    </mesh>
  );
  return (
    <group>
      <Box p={[0, 0.04, 0]} s={[8, 0.08, 7]} c="#40505f" />
      <Box p={[-1.4, 1.1, -1.5]} s={[0.15, 2.2, 0.15]} c="#a5b2c0" />
      <Box p={[1.4, 1.1, -1.5]} s={[0.15, 2.2, 0.15]} c="#a5b2c0" />
      <group position={[0, 0, -1.5]}>
        <mesh position={[0, 1.6, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.04, 0.04, 3.6, 8]} /><meshStandardMaterial color="#ccd4dc" metalness={0.6} roughness={0.3} />
        </mesh>
        {plate(-1.65)}{plate(1.65)}
      </group>
      {[-2, -1.2, 1.2, 2].map(x => (
        <group key={x} position={[x, 0.2, 1.5]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.05, 0.05, 0.5, 8]} /><meshStandardMaterial color="#ccd4dc" /></mesh>
          <mesh position={[-0.25, 0, 0]} castShadow><boxGeometry args={[0.12, 0.3, 0.3]} /><meshStandardMaterial color="#1e2c3a" /></mesh>
          <mesh position={[0.25, 0, 0]} castShadow><boxGeometry args={[0.12, 0.3, 0.3]} /><meshStandardMaterial color="#1e2c3a" /></mesh>
        </group>
      ))}
    </group>
  );
}

function Pilates() {
  return (
    <group>
      <Box p={[0, 0.06, 0]} s={[8, 0.12, 6]} c="#eee3ea" />
      {[-1.6, 1.6].map(x => (
        <group key={x} position={[x, 0, -0.5]}>
          <Box p={[0, 0.35, 0]} s={[1, 0.2, 3.2]} c="#7e5c75" />
          <Box p={[0, 0.5, -0.5]} s={[0.9, 0.12, 1.4]} c="#f7f2f5" />
          <Box p={[0, 0.8, 1.5]} s={[1, 0.08, 0.08]} c="#c2a3b8" />
        </group>
      ))}
      <mesh position={[0, 0.5, 2]} castShadow><sphereGeometry args={[0.38, 16, 12]} /><meshStandardMaterial color="#a3809a" /></mesh>
    </group>
  );
}

function Hiit() {
  const bell = (x, z) => (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.3, 0]} castShadow><sphereGeometry args={[0.3, 14, 10]} /><meshStandardMaterial color="#15202b" /></mesh>
      <mesh position={[0, 0.62, 0]} castShadow><torusGeometry args={[0.16, 0.05, 6, 14]} /><meshStandardMaterial color="#15202b" /></mesh>
    </group>
  );
  return (
    <group>
      <Box p={[0, 0.04, 0]} s={[8, 0.08, 7]} c="#f1a878" />
      <Box p={[-2, 0.3, -1.5]} s={[0.9, 0.6, 0.9]} c="#b24c17" />
      <Box p={[-0.8, 0.45, -1.5]} s={[0.9, 0.9, 0.9]} c="#d55f1f" />
      <Box p={[0.5, 0.6, -1.5]} s={[0.9, 1.2, 0.9]} c="#8e3c13" />
      {bell(1.8, 1.2)}{bell(2.6, 1.4)}
      {[-2.5, -1.5, -0.5].map(x => (
        <mesh key={x} position={[x, 0.25, 1.6]} castShadow><coneGeometry args={[0.18, 0.5, 10]} /><meshStandardMaterial color="#e8702a" /></mesh>
      ))}
    </group>
  );
}

const ZONE_PROPS = { yoga: Yoga, strength: Strength, pilates: Pilates, hiit: Hiit };

export default function Scenery() {
  const treeList = useMemo(() => trees(), []);
  return (
    <group>
      {/* water and the island's sandy edge */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.6, 0]} receiveShadow>
        <circleGeometry args={[ISLAND_R * 3, 64]} />
        <meshStandardMaterial color={WATER} roughness={0.4} />
      </mesh>
      <mesh position={[0, -0.32, 0]} receiveShadow>
        <cylinderGeometry args={[ISLAND_R + 0.5, ISLAND_R + 3, 0.6, 96]} />
        <meshStandardMaterial color={SAND} roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <circleGeometry args={[ISLAND_R, 96]} />
        <meshStandardMaterial color={GRASS} roughness={1} />
      </mesh>
      {/* plaza and the walk up to the track */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[SPAWN.x, 0.01, SPAWN.z + 10]} receiveShadow>
        <circleGeometry args={[15, 48]} />
        <meshStandardMaterial color={PAVE} roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, (TRACK.cz + TRACK.r + TRACK.w + SPAWN.z) / 2]} receiveShadow>
        <planeGeometry args={[6, SPAWN.z - (TRACK.cz + TRACK.r + TRACK.w) + 2]} />
        <meshStandardMaterial color={PAVE} roughness={1} />
      </mesh>
      {treeList.map((t, i) => <Tree key={i} i={i} {...t} />)}
      {ZONES.map(z => {
        const Props = ZONE_PROPS[z.id];
        return <group key={z.id} position={[z.x, 0, z.z]}><Props /></group>;
      })}
    </group>
  );
}
