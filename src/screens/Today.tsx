import { beachById } from '../data/beaches';
import type { Conditions } from '../lib/conditions';
import { clockFromInstant, headerStamp } from '../lib/time';
import { VERDICT_WORD } from '../lib/verdict';
import { ArrowRight, ChevronDown, DropIcon, FLAG_FILL, FlagIcon, InfoIcon, RefreshIcon, SeaweedIcon, WavesIcon } from '../components/Icons';
import { FactorTile, flagText, WindowBar } from '../components/ui';
import { DataNotice } from '../components/DataNotice';

const HORIZON_LABEL = { now: 'Right now', today: 'Today', tomorrow: 'Tomorrow' } as const;

export function Today(props: {
  conditions: Conditions;
  homeId: string;
  onOpenPicker: () => void;
  loading: boolean;
  onRefresh: () => void;
  fallback: boolean;
}) {
  const { conditions, homeId } = props;
  const beach = beachById(homeId);
  const c = conditions.beaches[beach.id];
  const verdict = c.result.verdict;
  const flag = flagText(c.flag.value, c.flag.source === 'estimated');
  const noGoHours = !c.hours.some((h) => h.verdict === 'go');
  const updated = conditions.kind === 'demo' ? 'Demo data' : conditions.nwsIssued ? `NWS ${clockFromInstant(conditions.nwsIssued)}` : '';

  return (
    <div className="stack">
      <header className="top">
        <button className="beach-button" onClick={props.onOpenPicker} aria-label={`Change beach. Current: ${beach.name}`}>
          <span className="eyebrow">{headerStamp()}</span>
          <span className="beach-name">
            {beach.name}
            <ChevronDown />
          </span>
        </button>
        <a className="icon-button" href="#/about" aria-label="About Flagline and its data">
          <InfoIcon size={20} />
        </a>
      </header>

      <DataNotice conditions={conditions} fallback={props.fallback} />

      <a className={`verdict-card v-${verdict}`} href={`#/beach/${beach.id}`}>
        <div className="verdict-meta">
          <span>{HORIZON_LABEL[c.horizon]}</span>
          <span>{updated}</span>
        </div>
        <div className="verdict-word">
          <span className="verdict-dot" aria-hidden="true" />
          {VERDICT_WORD[verdict]}.
        </div>
        <p className="verdict-summary">
          {c.result.summary}
          {c.horizon !== 'now' && c.window && c.window.verdict === 'go' ? ` Best ${c.window.label}.` : ''}
        </p>
        <span className="verdict-cta">
          What's behind this <ArrowRight />
        </span>
      </a>

      <div className="tiles">
        <FactorTile
          icon={<FlagIcon fill={c.flag.value ? FLAG_FILL[c.flag.value] : '#CFC8BC'} />}
          label="Lifeguard flag"
          value={flag.value}
          sub={flag.sub}
          source={c.flag.source}
        />
        <FactorTile
          icon={<WavesIcon />}
          label="Rip currents"
          value={c.rip.value ?? 'No forecast'}
          sub={c.surf ? `Surf ${c.surf.toLowerCase()}` : 'NWS surf forecast'}
          source={c.rip.source}
        />
        <FactorTile icon={<SeaweedIcon />} label="Seaweed" value={c.seaweed.value ?? 'Unknown'} sub={c.seaweed.value === 'Heavy' ? 'Mats on the sand' : 'Scattered clumps'} source={c.seaweed.source} />
        <FactorTile icon={<DropIcon />} label="Water quality" value={c.water.value ?? 'Unknown'} sub={c.water.value === 'Advisory' ? 'Swimming not advised' : 'Bacteria in range'} source={c.water.source} />
      </div>

      {c.hours.length > 0 && (
        <section className="card">
          <div className="card-row">
            <h2 className="card-title">{noGoHours ? (c.horizon === 'tomorrow' ? 'Tomorrow, hour by hour' : 'Today, hour by hour') : c.horizon === 'tomorrow' ? "Tomorrow's best window" : 'Best window today'}</h2>
            {c.window && (
              <span className={`window-label t-${c.window.verdict}`}>
                {noGoHours && c.window.startHour === c.hours[0].hour && c.window.endHour === c.hours[c.hours.length - 1].hour + 1
                  ? `${VERDICT_WORD[c.window.verdict]} all day`
                  : c.window.label}
              </span>
            )}
          </div>
          <WindowBar hours={c.hours} window={c.window} />
        </section>
      )}

      {conditions.kind === 'live' && (
        <div className="refresh-row">
          <span>{conditions.fetchedAt ? `Checked ${clockFromInstant(conditions.fetchedAt)}` : ''}</span>
          <button className="btn-ghost small" onClick={props.onRefresh} disabled={props.loading}>
            <RefreshIcon />
            {props.loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      )}
    </div>
  );
}
