import { useState, type ReactNode } from 'react';
import { beachById, ZONE_NAMES } from '../data/beaches';
import type { Conditions, Source } from '../lib/conditions';
import { clockFromLocal, compassPoint } from '../lib/time';
import { UV_MAYBE, VERDICT_WORD } from '../lib/verdict';
import { BackIcon, DropIcon, FLAG_FILL, FlagIcon, SeaweedIcon, StarIcon, SunIcon, WavesIcon } from '../components/Icons';
import { flagText, SourceTag, VerdictChip } from '../components/ui';
import { DataNotice } from '../components/DataNotice';

const LINKS = {
  nws: 'https://www.weather.gov/beach/mfl',
  saws: 'https://optics.marine.usf.edu/projects/saws.html',
  doh: 'https://www.floridahealth.gov/environmental-health/beach-water-quality/index.html',
  meteo: 'https://open-meteo.com/',
};

export function Beach(props: { id: string; conditions: Conditions; saved: string[]; onToggleSave: (id: string) => void; fallback: boolean }) {
  const beach = beachById(props.id);
  const c = props.conditions.beaches[beach.id];
  const [chart, setChart] = useState<'uv' | 'waves'>('uv');
  const isSaved = props.saved.includes(beach.id);
  const flag = flagText(c.flag.value, c.flag.source === 'estimated');
  const horizonText = c.horizon === 'now' ? 'right now' : c.horizon === 'today' ? 'today' : 'tomorrow';

  const values = c.hours.map((h) => (chart === 'uv' ? h.uv : h.wavesFt));
  const known = values.filter((v): v is number => v != null);
  const scaleMax = chart === 'uv' ? Math.max(11, ...known) : Math.max(4, ...known);
  const peakIdx = known.length ? values.indexOf(Math.max(...known)) : -1;

  return (
    <div className="stack">
      <header className="top">
        <a className="icon-button" href="#/" aria-label="Back to today">
          <BackIcon />
        </a>
        <button className="icon-button" onClick={() => props.onToggleSave(beach.id)} aria-pressed={isSaved} aria-label={isSaved ? `Remove ${beach.name} from saved beaches` : `Save ${beach.name}`}>
          <StarIcon filled={isSaved} />
        </button>
      </header>

      <div>
        <h1 className="page-title">{beach.name}</h1>
        <div className="muted">{beach.spot} · {ZONE_NAMES[beach.zone]}</div>
      </div>

      <DataNotice conditions={props.conditions} fallback={props.fallback} />

      <div className="pill-row">
        <VerdictChip verdict={c.result.verdict}>{`${VERDICT_WORD[c.result.verdict]} ${horizonText}`}</VerdictChip>
        {c.window && <span className="muted">Best window {c.window.label}</span>}
      </div>

      {c.result.reasons.length > 0 && (
        <ul className={`reasons r-${c.result.verdict}`}>
          {c.result.reasons.map((r) => (
            <li key={r.key}>{r.text}</li>
          ))}
        </ul>
      )}

      {c.hours.length > 0 && (
        <section className="card">
          <div className="card-row">
            <h2 className="card-title">{chart === 'uv' ? 'UV index by hour' : 'Offshore waves by hour'}</h2>
            <div className="segmented" role="group" aria-label="Chart">
              <button aria-pressed={chart === 'uv'} onClick={() => setChart('uv')}>UV</button>
              <button aria-pressed={chart === 'waves'} onClick={() => setChart('waves')}>Waves</button>
            </div>
          </div>
          <div
            className="bars"
            style={{ gridTemplateColumns: `repeat(${c.hours.length}, minmax(0, 1fr))` }}
            role="img"
            aria-label={c.hours.map((h, i) => `${h.label}: ${values[i] == null ? 'no data' : chart === 'uv' ? `UV ${Math.round(values[i]!)}` : `${values[i]!.toFixed(1)} ft`}`).join(', ')}
          >
            {c.hours.map((h, i) => {
              const v = values[i];
              const hot = chart === 'uv' && v != null && v >= UV_MAYBE;
              return (
                <div key={h.hour} className="bar-col">
                  <div className={`bar ${hot ? 'bar-hot' : i === peakIdx ? 'bar-peak' : ''}`} style={{ height: `${v == null ? 4 : Math.max(6, (v / scaleMax) * 100)}%` }} />
                </div>
              );
            })}
          </div>
          <div className="window-ticks" aria-hidden="true">
            {c.hours.filter((_, i) => i === 0 || i === c.hours.length - 1 || i === peakIdx).map((h) => {
              const v = values[c.hours.indexOf(h)];
              const peak = c.hours.indexOf(h) === peakIdx && v != null;
              return <span key={h.hour}>{peak ? `Peak ${chart === 'uv' ? Math.round(v!) : v!.toFixed(1) + ' ft'} · ${h.label}` : h.label}</span>;
            })}
          </div>
          <p className="fine">{chart === 'uv' ? `UV ${UV_MAYBE}+ turns an hour to Maybe.` : 'Model waves a few miles offshore. Surf at the shore is usually smaller.'}</p>
        </section>
      )}

      <div className="stats">
        <div><span className="stat-label">Surf</span><span className="stat-value">{c.surf ?? '–'}</span></div>
        <div><span className="stat-label">Water</span><span className="stat-value">{c.waterTempF != null ? `${Math.round(c.waterTempF)}°F` : '–'}</span></div>
        <div><span className="stat-label">Air</span><span className="stat-value">{c.airTempF != null ? `${Math.round(c.airTempF)}°F` : '–'}</span></div>
        <div><span className="stat-label">Wind</span><span className="stat-value">{c.windMph != null ? `${compassPoint(c.windDir)} ${Math.round(c.windMph)} mph` : '–'}</span></div>
      </div>

      {c.alerts.length > 0 && (
        <section className="card alert-card">
          <h2 className="card-title">NWS alerts</h2>
          {c.alerts.map((a) => (
            <p key={a.headline} className="alert-line"><strong>{a.event}.</strong> {a.headline}</p>
          ))}
        </section>
      )}

      <section className="card list-card">
        <h2 className="list-title">What's behind the verdict</h2>
        <Row icon={<FlagIcon size={20} fill={c.flag.value ? FLAG_FILL[c.flag.value] : '#CFC8BC'} />} title={`${flag.value} flag`} sub={c.flag.from} source={c.flag.source} meta={c.flag.updated} />
        <Row icon={<WavesIcon size={20} />} title={c.rip.value ? `${c.rip.value} rip current risk` : 'Rip risk unavailable'} sub={c.rip.from} source={c.rip.source} meta={c.rip.updated} link={LINKS.nws} />
        <Row icon={<SeaweedIcon size={20} />} title={`${c.seaweed.value ?? 'Unknown'} seaweed`} sub={c.seaweed.source === 'sample' ? 'USF Sargassum Watch has the outlook' : c.seaweed.from} source={c.seaweed.source} meta={c.seaweed.updated} link={LINKS.saws} />
        <Row icon={<DropIcon size={20} />} title={c.water.value === 'Advisory' ? 'Water-quality advisory' : `${c.water.value ?? 'Unknown'} water quality`} sub={c.water.source === 'sample' ? 'Florida Healthy Beaches has real tests' : c.water.from} source={c.water.source} meta={c.water.updated} link={LINKS.doh} />
        <Row icon={<SunIcon size={20} color="#B7791F" />} title={c.uv.value != null ? `UV ${Math.round(c.uv.value)}${c.horizon === 'now' ? ' now' : ' peak'}` : 'UV unavailable'} sub={c.uv.from} source={c.uv.source} link={LINKS.meteo} last />
      </section>

      <p className="fine">
        Flags outrank forecasts. If the lifeguard flies a different flag, go by the flag.
        {c.sunset ? ` Sunset ${clockFromLocal(c.sunset)}.` : ''} Flagline is a design concept: always follow lifeguard instructions.
      </p>
    </div>
  );
}

function Row(props: { icon: ReactNode; title: string; sub: string; source: Source; meta?: string; link?: string; last?: boolean }) {
  return (
    <div className={props.last ? 'factor-row last' : 'factor-row'}>
      <span className="factor-icon">{props.icon}</span>
      <div className="factor-main">
        <div className="factor-title">{props.title}</div>
        <div className="factor-sub">
          {props.link ? (
            <a href={props.link} target="_blank" rel="noreferrer">
              {props.sub}
            </a>
          ) : (
            props.sub
          )}
        </div>
      </div>
      <div className="factor-side">
        <SourceTag source={props.source} />
        {props.meta && <span className="factor-meta">{props.meta}</span>}
      </div>
    </div>
  );
}
