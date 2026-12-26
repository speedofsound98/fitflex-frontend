// Track.jsx — the running track: stadium surface, lane lines, kerb, start line, the start pad and
// a flag at each checkpoint (the next one turns orange during a lap). Geometry comes from race.js.
import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Shape, Path, ShapeGeometry, ExtrudeGeometry } from 'three';
import { TRACK, GATES } from './race';
import { START_PAD } from './layout';
import { paintTexture } from './canvasText';

const { cx, cz, half, r, w } = TRACK;

// A stadium outline at `rad` around the infield, in shape coordinates (shape y = world −z, because
// the flat shape is turned to lie on the ground).
function stadium(path, rad) {
  path.moveTo(cx - half, -(cz + rad));
  path.lineTo(cx + half, -(cz + rad));
  path.absarc(cx + half, -cz, rad, -Math.PI / 2, Math.PI / 2, false);
  path.lineTo(cx - half, -(cz - rad));
  path.absarc(cx - half, -cz, rad, Math.PI / 2, Math.PI * 1.5, false);
  return path;
}
function ringShape(outer, inner) {
  const s = stadium(new Shape(), outer);
  s.holes.push(stadium(new Path(), inner));
  return s;
}
const ring = (outer, inner) => new ShapeGeometry(ringShape(outer, inner), 48);

function Flat({ geometry, color, y = 0.02 }) {
  return (
    <mesh geometry={geometry} rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]} receiveShadow>
      <meshStandardMaterial color={color} roughness={0.95} />
    </mesh>
  );
}

function Flag({ gate, active }) {
  const dx = gate.b[0] - gate.a[0], dz = gate.b[1] - gate.a[1], len = Math.hypot(dx, dz);
  const x = gate.a[0] + dx / len * (w + 0.7), z = gate.a[1] + dz / len * (w + 0.7);
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 1.3, 0]} castShadow><cylinderGeometry args={[0.05, 0.05, 2.6, 6]} /><meshStandardMaterial color="#ccd4dc" /></mesh>
      <mesh position={[0, 2.25, 0.35]} castShadow>
        <boxGeometry args={[0.04, 0.6, 0.7]} />
        <meshStandardMaterial color={active ? '#e8702a' : '#f7f4ee'} emissive={active ? '#e8702a' : '#000000'} emissiveIntensity={active ? 0.5 : 0} />
      </mesh>
    </group>
  );
}

function StartPad({ racing }) {
  const ref = useRef();
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const k = racing ? 1 : 1 + Math.sin(clock.elapsedTime * 3) * 0.06;
    ref.current.scale.set(k, k, 1);
  });
  return (
    <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]} position={[START_PAD.x, 0.05, START_PAD.z]}>
      <ringGeometry args={[START_PAD.r - 0.25, START_PAD.r, 40]} />
      <meshStandardMaterial color="#e8702a" emissive="#e8702a" emissiveIntensity={0.35} />
    </mesh>
  );
}

export default function Track({ nextGate = -1, racing = false }) {
  const geo = useMemo(() => ({
    infield: new ShapeGeometry(stadium(new Shape(), r), 48),
    surface: ring(r + w, r),
    kerb: new ExtrudeGeometry(ringShape(r + 0.18, r), { depth: 0.16, bevelEnabled: false, curveSegments: 48 }),
    lanes: [1, 2, 3].map(k => ring(r + k * (w / 4) + 0.04, r + k * (w / 4) - 0.04)),
    edge: ring(r + w + 0.08, r + w),
  }), []);
  const paint = useMemo(() => paintTexture('FitFlex'), []);
  useEffect(() => () => {
    Object.values(geo).flat().forEach(g => g.dispose());
    paint.dispose();
  }, [geo, paint]);

  return (
    <group>
      <Flat geometry={geo.infield} color="#a9bf94" y={0.015} />
      <Flat geometry={geo.surface} color="#c4633b" y={0.02} />
      {geo.lanes.map((g, i) => <Flat key={i} geometry={g} color="#f7f4ee" y={0.025} />)}
      <Flat geometry={geo.edge} color="#f7f4ee" y={0.025} />
      {/* the kerb is a low white wall: the infield can't be crossed */}
      <mesh geometry={geo.kerb} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      {/* start / finish line */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0.03, cz + r + w / 2]}>
        <planeGeometry args={[0.35, w]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0.02, cz]}>
        <planeGeometry args={[18, 4.5]} />
        <meshStandardMaterial map={paint} transparent depthWrite={false} />
      </mesh>
      <StartPad racing={racing} />
      {GATES.slice(0, 3).map((g, i) => <Flag key={i} gate={g} active={racing && nextGate === i} />)}
    </group>
  );
}
