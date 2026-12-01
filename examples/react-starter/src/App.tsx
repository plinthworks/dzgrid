// A first DzGrid in React, with made-up data: 50 000 moons, a cell drawn by a React component, a search held in state.
import { useMemo, useState } from 'react';
import { DzGrid, type DzColumns, type DzPartProps } from '@dzgrid/react';
import { EN } from '@dzgrid/dom/locales/en';

type Moon = { id: string; name: string; planet: string; radius: number; found: string; visited: boolean };

const PLANETS = ['Arvo', 'Bellis', 'Corran', 'Dune', 'Esk'];
const SYLLABLES = ['ka', 'lo', 'mi', 'ner', 'qu', 'sa', 'tel', 'vy', 'zo'];

function makeMoons(n: number): Moon[] {
  let seed = 42;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const word = () => Array.from({ length: 2 + Math.floor(rnd() * 2) }, () => SYLLABLES[Math.floor(rnd() * SYLLABLES.length)]).join('');
  return Array.from({ length: n }, (_, i) => ({
    id: `m${i}`,
    name: word()[0]!.toUpperCase() + word().slice(1),
    planet: PLANETS[i % PLANETS.length]!,
    radius: Math.round(rnd() * 3000),
    found: `${1900 + Math.floor(rnd() * 126)}-0${1 + Math.floor(rnd() * 9)}-1${Math.floor(rnd() * 9)}`,
    visited: rnd() > 0.8,
  }));
}

function Visited({ cell }: DzPartProps<'cell'>) {
  return <span style={{ opacity: cell.value ? 1 : 0.5 }}>{cell.value ? '✓ visited' : 'not yet'}</span>;
}

const COLUMNS: DzColumns<Moon> = [
  { id: 'name', header: 'Moon', flex: 1 },
  { id: 'planet', header: 'Planet', width: 130 },
  { id: 'radius', header: 'Radius (km)', type: 'number', width: 140 },
  { id: 'found', header: 'Found', type: 'day', width: 130 },
  { id: 'visited', header: 'Visited', type: 'boolean', width: 130, ui: { cell: Visited } },
];

export function App() {
  const moons = useMemo(() => makeMoons(50_000), []);
  const [quick, setQuick] = useState('');
  const [clicked, setClicked] = useState('');
  return (
    <main style={{ font: '15px system-ui, sans-serif', padding: 16 }}>
      <h1 style={{ fontSize: 20 }}>DzGrid + React</h1>
      <p>
        <input value={quick} onChange={(e) => setQuick(e.target.value)} placeholder="Search" aria-label="Search the moons" /> {clicked}
      </p>
      <div style={{ height: 520, display: 'flex', flexDirection: 'column' }}>
        <DzGrid
          rows={moons}
          columns={COLUMNS}
          getRowId={(m) => m.id}
          messages={EN}
          locale="en-GB"
          label="Moons"
          quick={quick}
          onQuickChanged={(e) => setQuick(e.text)}
          onCellClicked={(e) => setClicked(`${e.column}: ${String(e.row.key)}`)}
        />
      </div>
    </main>
  );
}
