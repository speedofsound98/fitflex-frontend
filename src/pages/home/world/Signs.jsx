// Signs.jsx — everything with words on it: signposts to the rest of the site, fact boards, the
// sport areas' signs and the record board. Text is passed in already translated; textures are
// rebuilt when the language (or the board) changes. Clicking a sign does the same as walking up
// to it and pressing Enter.
import React, { useEffect, useMemo } from 'react';
import { SIGNS, FACTS, ZONES, BOARD } from './layout';
import { signTexture, factTexture, boardTexture } from './canvasText';

function useTexture(make, deps) {
  // eslint-disable-next-line react-hooks/exhaustive-deps -- callers pass the inputs as deps
  const tex = useMemo(make, deps);
  useEffect(() => () => tex?.dispose(), [tex]);
  return tex;
}

const pointer = {
  onPointerOver: (e) => { e.stopPropagation(); document.body.style.cursor = 'pointer'; },
  onPointerOut: () => { document.body.style.cursor = ''; },
};

function Post({ x, z, h = 2.6 }) {
  return (
    <mesh position={[x, h / 2, z]} castShadow>
      <cylinderGeometry args={[0.07, 0.09, h, 8]} />
      <meshStandardMaterial color="#8a6a4f" roughness={1} />
    </mesh>
  );
}

function Sign({ x, z, title, sub, color, rtl, ready, onClick }) {
  const tex = useTexture(() => (ready ? signTexture({ title, sub, bg: color, rtl }) : null), [title, sub, color, rtl, ready]);
  return (
    <group onClick={(e) => { e.stopPropagation(); onClick(); }} {...pointer}>
      <Post x={x} z={z} h={2.9} />
      <mesh position={[x, 2.4, z]} castShadow>
        <boxGeometry args={[2.5, 1.25, 0.1]} />
        <meshStandardMaterial color={color} />
      </mesh>
      {tex && (
        <mesh position={[x, 2.4, z + 0.056]}>
          <planeGeometry args={[2.5, 1.25]} />
          <meshStandardMaterial map={tex} />
        </mesh>
      )}
    </group>
  );
}

function Fact({ x, z, title, body, rtl, ready, onClick }) {
  const tex = useTexture(() => (ready ? factTexture({ title, body, rtl }) : null), [title, body, rtl, ready]);
  return (
    <group position={[x, 0, z]} onClick={(e) => { e.stopPropagation(); onClick(); }} {...pointer}>
      <mesh position={[0, 0.55, 0]} castShadow><boxGeometry args={[0.16, 1.1, 0.16]} /><meshStandardMaterial color="#8a6a4f" /></mesh>
      <group position={[0, 1.25, 0.15]} rotation={[-0.55, 0, 0]}>
        <mesh castShadow><boxGeometry args={[2.1, 1.32, 0.08]} /><meshStandardMaterial color="#8a6a4f" /></mesh>
        {tex && (
          <mesh position={[0, 0, 0.045]}>
            <planeGeometry args={[2, 1.25]} />
            <meshStandardMaterial map={tex} />
          </mesh>
        )}
      </group>
    </group>
  );
}

function Board({ title, sub, rows, empty, rtl, ready, onClick }) {
  const key = rows.map(r => `${r.rank}${r.name}${r.time}`).join('|');
  const tex = useTexture(() => (ready ? boardTexture({ title, sub, rows, empty, rtl }) : null), [title, sub, key, empty, rtl, ready]);
  const { x, z, w, h } = BOARD;
  return (
    <group onClick={(e) => { e.stopPropagation(); onClick(); }} {...pointer}>
      {[-w / 2 + 0.6, w / 2 - 0.6].map(px => (
        <mesh key={px} position={[x + px, (h + 2) / 2, z - 0.2]} castShadow>
          <boxGeometry args={[0.35, h + 2, 0.35]} />
          <meshStandardMaterial color="#2c3e50" />
        </mesh>
      ))}
      <mesh position={[x, 2 + h / 2, z - 0.1]} castShadow>
        <boxGeometry args={[w + 0.4, h + 0.4, 0.25]} />
        <meshStandardMaterial color="#1e2c3a" />
      </mesh>
      {tex && (
        <mesh position={[x, 2 + h / 2, z + 0.04]}>
          <planeGeometry args={[w, h]} />
          <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

// labels: { signs: {id: {title, sub}}, zones: {id: {title, sub}}, facts: {id: {title, body}}, board: {title, sub, empty} }
export default function Signs({ labels, rows, rtl, ready, onSelect }) {
  return (
    <group>
      {SIGNS.map(s => (
        <Sign key={s.id} x={s.x} z={s.z} color={s.color} rtl={rtl} ready={ready}
          title={labels.signs[s.id].title} sub={labels.signs[s.id].sub} onClick={() => onSelect({ kind: 'sign', id: s.id })} />
      ))}
      {ZONES.map(zn => (
        <Sign key={zn.id} x={zn.x} z={zn.z + 3.6} color={zn.color} rtl={rtl} ready={ready}
          title={labels.zones[zn.id].title} sub={labels.zones[zn.id].sub} onClick={() => onSelect({ kind: 'zone', id: zn.id })} />
      ))}
      {FACTS.map(f => (
        <Fact key={f.id} x={f.x} z={f.z} rtl={rtl} ready={ready}
          title={labels.facts[f.id].title} body={labels.facts[f.id].body} onClick={() => onSelect({ kind: 'fact', id: f.id })} />
      ))}
      <Board {...labels.board} rows={rows} rtl={rtl} ready={ready} onClick={() => onSelect({ kind: 'board', id: 'board' })} />
    </group>
  );
}
