import { BEACHES, beachById, milesBetween } from '../data/beaches';
import type { Conditions } from '../lib/conditions';
import { VERDICT_WORD } from '../lib/verdict';
import { LocateIcon } from '../components/Icons';
import { VerdictChip } from '../components/ui';
import { DataNotice } from '../components/DataNotice';

const W = 342;
const H = 440;
const LAT_TOP = 26.52;
const LAT_BOTTOM = 25.72;
const MIN_GAP = 50;

const yForLat = (lat: number) => 24 + ((LAT_TOP - lat) / (LAT_TOP - LAT_BOTTOM)) * (H - 48);
const coastX = (y: number) => 118 + 9 * Math.sin(y / 62) - (y / H) * 10;

function landPath(): string {
  const pts: string[] = [];
  for (let y = 0; y <= H; y += 10) pts.push(`${coastX(y).toFixed(1)} ${y}`);
  return `M0 0 L${pts.join(' L')} L0 ${H} Z`;
}

function intracoastal(): string {
  const pts: string[] = [];
  for (let y = 0; y <= H; y += 10) pts.push(`${(coastX(y) - 28 + 4 * Math.sin(y / 40)).toFixed(1)} ${y}`);
  return `M${pts.join(' L')}`;
}

export function MapScreen(props: {
  conditions: Conditions;
  homeId: string;
  origin: { lat: number; lon: number } | null;
  onLocate: () => void;
  locating: boolean;
  fallback: boolean;
}) {
  const { conditions } = props;
  const home = beachById(props.homeId);
  const from = props.origin ?? home;

  // Real positions for the dots, then labels nudged apart so they never overlap.
  const pins = BEACHES.map((b) => ({ beach: b, y: yForLat(b.lat) }));
  const labels = pins.map((p) => p.y);
  for (let i = 1; i < labels.length; i++) labels[i] = Math.max(labels[i], labels[i - 1] + MIN_GAP);
  const overflow = labels[labels.length - 1] - (H - 30);
  if (overflow > 0) for (let i = 0; i < labels.length; i++) labels[i] -= overflow;
  for (let i = 0; i < labels.length; i++) labels[i] = Math.max(labels[i], 26 + i * MIN_GAP);

  const sorted = [...BEACHES].sort((a, b) => milesBetween(from, a) - milesBetween(from, b));

  return (
    <div className="stack">
      <header className="top">
        <h1 className="page-title small">Beaches nearby</h1>
        <button className="btn-outline" onClick={props.onLocate} disabled={props.locating} aria-label="Sort beaches by distance from my location">
          <LocateIcon />
          {props.locating ? 'Locating…' : props.origin ? 'Near you' : 'Locate me'}
        </button>
      </header>

      <DataNotice conditions={conditions} fallback={props.fallback} />

      <div className="map" style={{ height: H }}>
        <svg className="map-svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <path d={landPath()} fill="#EAE2D2" stroke="#D3C7B0" strokeWidth="2" />
          <path d={intracoastal()} stroke="#BCD7E2" strokeWidth="6" fill="none" strokeLinecap="round" />
          {[60, 150, 250, 350].map((y) => (
            <path key={y} d={`M${250 + (y % 3) * 12} ${y}c6 0 6-4 12-4s6 4 12 4`} stroke="#AFCFDB" strokeWidth="2" fill="none" strokeLinecap="round" />
          ))}
          {pins.map((p, i) => (
            <g key={p.beach.id}>
              <path d={`M${coastX(p.y)} ${p.y} L${coastX(labels[i]) + 16} ${labels[i]}`} stroke="#0F2536" strokeOpacity="0.35" strokeWidth="1.5" />
              <circle cx={coastX(p.y)} cy={p.y} r="4" fill="#0F2536" />
            </g>
          ))}
        </svg>
        {props.origin && (
          <div className="you-dot" style={{ left: `${((coastX(yForLat(props.origin.lat)) - 26) / W) * 100}%`, top: yForLat(props.origin.lat) - 8 }} role="img" aria-label="You are here" />
        )}
        {pins.map((p, i) => {
          const c = conditions.beaches[p.beach.id];
          const isHome = p.beach.id === home.id;
          return (
            <a
              key={p.beach.id}
              href={`#/beach/${p.beach.id}`}
              className={isHome ? 'pin pin-home' : 'pin'}
              style={{ left: `${((coastX(labels[i]) + 16) / W) * 100}%`, top: labels[i] - 20 }}
              aria-label={`${p.beach.name}: ${VERDICT_WORD[c.result.verdict]}`}
            >
              <span className={`pin-dot dot-${c.result.verdict}`} aria-hidden="true" />
              {p.beach.shortName} · {VERDICT_WORD[c.result.verdict]}
            </a>
          );
        })}
      </div>

      <section className="card list-card">
        <h2 className="list-title">{props.origin ? 'Closest to you' : `Closest to ${home.name}`}</h2>
        {sorted.map((b, i) => {
          const c = conditions.beaches[b.id];
          const flagWord = c.flag.value ? `${c.flag.source === 'estimated' ? 'likely ' : ''}${c.flag.value.replace('-', ' ')} flag` : 'flag unknown';
          return (
            <a key={b.id} href={`#/beach/${b.id}`} className={i === sorted.length - 1 ? 'row last' : 'row'}>
              <span className="row-main">
                <span className="row-title">{b.name}</span>
                <span className="row-sub">{milesBetween(from, b) < 0.1 ? 'Your beach' : `${milesBetween(from, b).toFixed(1)} mi`} · {flagWord}</span>
              </span>
              <VerdictChip verdict={c.result.verdict} />
            </a>
          );
        })}
      </section>
    </div>
  );
}
