// Runner.jsx — the person you move around the world: a low-poly figure made of simple shapes.
// It reads its position, heading and speed from `body` (a ref the game loop writes) every frame,
// and swings its arms and legs with its speed.
import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

const SKIN = '#c99a77', SHIRT = '#e8702a', SHORTS = '#1e2c3a', SHOE = '#f7f4ee', HAIR = '#2a2328';

function Limb({ pivot, length, radius, color, children, refFn }) {
  return (
    <group position={pivot} ref={refFn}>
      <mesh position={[0, -length / 2 - radius, 0]} castShadow>
        <capsuleGeometry args={[radius, length, 4, 8]} />
        <meshStandardMaterial color={color} roughness={0.8} />
      </mesh>
      {children}
    </group>
  );
}

export default function Runner({ body }) {
  const root = useRef(), torso = useRef();
  const legL = useRef(), legR = useRef(), armL = useRef(), armR = useRef();
  const phase = useRef(0);

  useFrame((state, dt) => {
    const b = body.current;
    if (!root.current || !b) return;
    const f = Math.min(1, b.speed / 6);
    phase.current += Math.min(dt, 0.05) * (3 + b.speed * 1.35);
    const s = Math.sin(phase.current);
    const swing = s * 0.9 * f;
    root.current.position.set(b.x, Math.abs(Math.cos(phase.current)) * 0.07 * f, b.z);
    root.current.rotation.y = b.heading;
    torso.current.rotation.x = 0.16 * f + Math.sin(state.clock.elapsedTime * 2) * 0.015 * (1 - f);
    legL.current.rotation.x = swing;
    legR.current.rotation.x = -swing;
    armL.current.rotation.x = -swing * 0.85;
    armR.current.rotation.x = swing * 0.85;
  });

  return (
    <group ref={root}>
      {/* legs */}
      <Limb refFn={legL} pivot={[0.13, 0.92, 0]} length={0.5} radius={0.1} color={SKIN}>
        <mesh position={[0, -0.12, 0]} castShadow><capsuleGeometry args={[0.13, 0.12, 4, 8]} /><meshStandardMaterial color={SHORTS} /></mesh>
        <mesh position={[0, -0.86, 0.06]} castShadow><boxGeometry args={[0.16, 0.1, 0.3]} /><meshStandardMaterial color={SHOE} /></mesh>
      </Limb>
      <Limb refFn={legR} pivot={[-0.13, 0.92, 0]} length={0.5} radius={0.1} color={SKIN}>
        <mesh position={[0, -0.12, 0]} castShadow><capsuleGeometry args={[0.13, 0.12, 4, 8]} /><meshStandardMaterial color={SHORTS} /></mesh>
        <mesh position={[0, -0.86, 0.06]} castShadow><boxGeometry args={[0.16, 0.1, 0.3]} /><meshStandardMaterial color={SHOE} /></mesh>
      </Limb>
      {/* torso, head, arms lean together */}
      <group ref={torso} position={[0, 0.92, 0]}>
        <mesh position={[0, 0.42, 0]} castShadow>
          <capsuleGeometry args={[0.27, 0.36, 4, 10]} />
          <meshStandardMaterial color={SHIRT} roughness={0.7} />
        </mesh>
        <mesh position={[0, 1.02, 0]} castShadow>
          <sphereGeometry args={[0.21, 16, 12]} />
          <meshStandardMaterial color={SKIN} roughness={0.8} />
        </mesh>
        <mesh position={[0, 1.08, -0.03]} scale={[1.05, 0.8, 1.05]} castShadow>
          <sphereGeometry args={[0.21, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color={HAIR} roughness={0.9} />
        </mesh>
        <Limb refFn={armL} pivot={[0.34, 0.68, 0]} length={0.42} radius={0.075} color={SKIN} />
        <Limb refFn={armR} pivot={[-0.34, 0.68, 0]} length={0.42} radius={0.075} color={SKIN} />
      </group>
    </group>
  );
}
