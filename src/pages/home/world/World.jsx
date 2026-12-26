// World.jsx — the scene inside the canvas and the game loop. Every frame it reads the keys (or the
// spot you clicked), moves the runner within the speed rules, keeps them out of solid things,
// advances the lap, finds what's within reach, and follows with the camera and the sun.
// Shared state lives in refs owned by HomeWorld: body (position/velocity), keys, target, race.
import React, { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import Runner from './Runner';
import Scenery from './Scenery';
import Track from './Track';
import Signs from './Signs';
import { RUN_SPEED, TOP_SPEED, stepRace } from './race';
import { ISLAND_R, trees, colliders, resolve, interactables, nearest } from './layout';

const lerpAngle = (a, b, t) => {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

function Sun({ body }) {
  const light = useRef();
  const { scene } = useThree();
  useFrame(() => {
    const b = body.current, l = light.current;
    if (!l) return;
    l.position.set(b.x + 18, 32, b.z + 14);
    l.target.position.set(b.x, 0, b.z);
    if (!l.target.parent) scene.add(l.target);
  });
  return (
    <directionalLight ref={light} color="#fff4e5" intensity={1.7} castShadow
      shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004}
      shadow-camera-left={-34} shadow-camera-right={34} shadow-camera-top={34} shadow-camera-bottom={-34}
      shadow-camera-near={1} shadow-camera-far={90} />
  );
}

function Target({ target }) {
  const ref = useRef();
  useFrame(({ clock }) => {
    const t = target.current, m = ref.current;
    if (!m) return;
    m.visible = !!t;
    if (t) { m.position.set(t.x, 0.06, t.z); const k = 1 + Math.sin(clock.elapsedTime * 6) * 0.1; m.scale.set(k, k, 1); }
  });
  return (
    <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
      <ringGeometry args={[0.35, 0.5, 24]} />
      <meshBasicMaterial color="#e8702a" />
    </mesh>
  );
}

export default function World({ body, keys, target, raceRef, onRaceChange, onNear, labels, rows, rtl, ready, onSelect, race }) {
  const solid = useMemo(() => colliders(trees()), []);
  const items = useMemo(() => interactables(), []);
  const lastNear = useRef(null);
  const look = useRef(new Vector3(body.current.x, 0.8, body.current.z - 3));
  const camGoal = useRef(new Vector3());

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    if (dt <= 0) return;
    const b = body.current, k = keys.current, now = performance.now();
    const current = raceRef.current;
    const frozen = current.state === 'countdown';

    // where do we want to go?
    let ix = (k.right ? 1 : 0) - (k.left ? 1 : 0), iz = (k.down ? 1 : 0) - (k.up ? 1 : 0);
    if (ix || iz) target.current = null;
    else if (target.current) {
      const dx = target.current.x - b.x, dz = target.current.z - b.z, d = Math.hypot(dx, dz);
      if (d < 0.3) target.current = null; else { ix = dx / d; iz = dz / d; }
    }
    if (frozen) { ix = 0; iz = 0; }
    const len = Math.hypot(ix, iz);
    if (len > 0) { ix /= len; iz /= len; }
    const want = len > 0 ? (k.shift ? TOP_SPEED : RUN_SPEED) : 0;

    // ease towards it, never faster than TOP_SPEED (the race board's floor relies on it)
    const blend = 1 - Math.exp(-dt * 9);
    b.vx += (ix * want - b.vx) * blend;
    b.vz += (iz * want - b.vz) * blend;
    const sp = Math.hypot(b.vx, b.vz);
    if (sp > TOP_SPEED) { b.vx *= TOP_SPEED / sp; b.vz *= TOP_SPEED / sp; }
    if (frozen) { b.vx = 0; b.vz = 0; }

    const prev = [b.x, b.z];
    const next = resolve([b.x + b.vx * dt, b.z + b.vz * dt], solid);
    const moved = Math.hypot(next[0] - prev[0], next[1] - prev[1]);
    b.speed += (Math.min(TOP_SPEED, moved / dt) - b.speed) * (1 - Math.exp(-dt * 12));
    b.x = next[0]; b.z = next[1];
    if (sp > 0.4) b.heading = lerpAngle(b.heading, Math.atan2(b.vx, b.vz), 1 - Math.exp(-dt * 12));

    const stepped = stepRace(current, prev, next, now);
    if (stepped !== current) { raceRef.current = stepped; onRaceChange(stepped); }

    const n = nearest(items, b.x, b.z);
    if ((n && `${n.kind}:${n.id}`) !== (lastNear.current && `${lastNear.current.kind}:${lastNear.current.id}`)) {
      lastNear.current = n;
      onNear(n);
    }

    // camera: behind and above, a little ahead of where you're heading
    camGoal.current.set(b.x + b.vx * 0.25, 21, b.z + 21 + b.vz * 0.25);
    state.camera.position.lerp(camGoal.current, 1 - Math.exp(-dt * 3.5));
    look.current.lerp({ x: b.x + b.vx * 0.3, y: 0.8, z: b.z - 3 + b.vz * 0.3 }, 1 - Math.exp(-dt * 5));
    state.camera.lookAt(look.current);
  });

  const go = (e) => {
    e.stopPropagation();
    if (raceRef.current.state === 'countdown') return;
    target.current = { x: e.point.x, z: e.point.z };
  };

  return (
    <>
      <color attach="background" args={['#cfe0e6']} />
      <fog attach="fog" args={['#cfe0e6', 70, 150]} />
      <hemisphereLight args={['#f6f1e7', '#9fb59a', 1.0]} />
      <Sun body={body} />
      <Scenery />
      <Track nextGate={race.state === 'running' ? race.next : -1} racing={race.state === 'running' || race.state === 'countdown'} />
      <Signs labels={labels} rows={rows} rtl={rtl} ready={ready} onSelect={onSelect} />
      <Runner body={body} />
      <Target target={target} />
      {/* click anywhere on the ground to walk there */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} onClick={go}>
        <circleGeometry args={[ISLAND_R, 48]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </>
  );
}
