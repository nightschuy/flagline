import type { ReactNode } from 'react';
import { BEACHES, beachById, milesBetween } from '../data/beaches';
import type { BeachConditions, Conditions, Source } from '../lib/conditions';
import { href, type Route } from '../lib/router';
import { VERDICT_WORD, type FlagColor, type HourVerdict, type Verdict, type Window } from '../lib/verdict';
import { BellIcon, LocateIcon, MapIcon, SunIcon } from './Icons';

const SOURCE_TEXT: Record<Source, string> = { live: 'Live', estimated: 'Est.', sample: 'Sample', demo: 'Demo' };

export function SourceTag({ source }: { source: Source }) {
  return <span className={`tag tag-${source}`}>{SOURCE_TEXT[source]}</span>;
}

export function VerdictChip({ verdict, children }: { verdict: Verdict; children?: ReactNode }) {
  return (
    <span className={`chip chip-${verdict}`}>
      <span className="chip-dot" aria-hidden="true" />
      {children ?? VERDICT_WORD[verdict]}
    </span>
  );
}

export function FactorTile(props: { icon: ReactNode; label: string; value: string; sub: string; source: Source }) {
  return (
    <div className="tile">
      <span className="tile-label">
        {props.icon}
        {props.label}
      </span>
      <div className="tile-value-row">
        <span className="tile-value">{props.value}</span>
        <SourceTag source={props.source} />
      </div>
      <div className="tile-sub">{props.sub}</div>
    </div>
  );
}

export function flagText(color: FlagColor | null, estimated: boolean): { value: string; sub: string } {
  const names: Record<FlagColor, [string, string]> = {
    green: ['Green', 'Low hazard'],
    yellow: ['Yellow', 'Medium hazard'],
    red: ['Red', 'High hazard'],
    'double-red': ['Double red', 'Water closed'],
  };
  if (!color) return { value: 'Unknown', sub: 'Check the tower' };
  const [name, meaning] = names[color];
  return estimated ? { value: `Likely ${name.toLowerCase()}`, sub: 'Check the tower' } : { value: name, sub: meaning };
}

export function WindowBar({ hours, window, compact = false }: { hours: HourVerdict[]; window: Window | null; compact?: boolean }) {
  if (!hours.length) return null;
  const desc = window ? `${VERDICT_WORD[window.verdict]} from ${window.label}` : 'No hourly forecast';
  const ticks = hours.filter((_, i) => i === 0 || i === hours.length - 1 || i % 3 === 0);
  return (
    <div className={compact ? 'window compact' : 'window'}>
      <div className="window-bars" style={{ gridTemplateColumns: `repeat(${hours.length}, minmax(0, 1fr))` }} role="img" aria-label={`Hour by hour: ${hours.map((h) => `${h.label} ${VERDICT_WORD[h.verdict]}`).join(', ')}. Best: ${desc}.`}>
        {hours.map((h) => (
          <div key={h.hour} className={`window-bar bar-${h.verdict}`} title={`${h.label}: ${VERDICT_WORD[h.verdict]}${h.uv != null ? ` · UV ${Math.round(h.uv)}` : ''}`} />
        ))}
      </div>
      <div className="window-ticks" aria-hidden="true">
        {ticks.map((h) => (
          <span key={h.hour}>{h.label.replace(' AM', 'a').replace(' PM', 'p')}</span>
        ))}
      </div>
    </div>
  );
}

const TABS: { route: Route; label: string; Icon: typeof SunIcon }[] = [
  { route: { name: 'today' }, label: 'Today', Icon: SunIcon },
  { route: { name: 'map' }, label: 'Map', Icon: MapIcon },
  { route: { name: 'alerts' }, label: 'Alerts', Icon: BellIcon },
];

export function TabBar({ current }: { current: Route['name'] }) {
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map(({ route, label, Icon }) => {
        const active = current === route.name || (route.name === 'today' && current === 'beach');
        return (
          <a key={label} href={href(route)} className={active ? 'tab active' : 'tab'} aria-current={active ? 'page' : undefined}>
            <Icon color={active ? '#0F2536' : '#55636E'} />
            {label}
          </a>
        );
      })}
    </nav>
  );
}

export function BeachPicker(props: {
  open: boolean;
  onClose: () => void;
  onPick: (id: string) => void;
  conditions: Conditions | null;
  currentId: string;
  origin: { lat: number; lon: number } | null;
  onLocate: () => void;
  locating: boolean;
}) {
  if (!props.open) return null;
  const from = props.origin ?? beachById(props.currentId);
  const list = [...BEACHES].sort((a, b) => milesBetween(from, a) - milesBetween(from, b));
  return (
    <div className="sheet-backdrop" onClick={props.onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Choose a beach" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h2>Choose a beach</h2>
          <button className="btn-ghost" onClick={props.onClose}>
            Done
          </button>
        </div>
        <button className="btn-outline locate" onClick={props.onLocate} disabled={props.locating}>
          <LocateIcon />
          {props.locating ? 'Finding you…' : props.origin ? 'Sorted by distance from you' : 'Use my location'}
        </button>
        <ul className="list">
          {list.map((b) => {
            const c: BeachConditions | undefined = props.conditions?.beaches[b.id];
            return (
              <li key={b.id}>
                <button className={b.id === props.currentId ? 'row row-button selected' : 'row row-button'} onClick={() => props.onPick(b.id)}>
                  <span className="row-main">
                    <span className="row-title">{b.name}</span>
                    <span className="row-sub">{milesBetween(from, b).toFixed(1)} mi · {b.spot}</span>
                  </span>
                  {c && <VerdictChip verdict={c.result.verdict} />}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
