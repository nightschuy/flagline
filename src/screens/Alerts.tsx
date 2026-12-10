import { beachById } from '../data/beaches';
import type { Conditions } from '../lib/conditions';
import { KEYS, readStored, useStored } from '../lib/store';
import { relativeStamp } from '../lib/time';
import { VERDICT_WORD, type Verdict } from '../lib/verdict';
import { PlusIcon } from '../components/Icons';
import { VerdictChip } from '../components/ui';

const OPTIONS = [
  { key: 'purple', title: 'Purple flag goes up', sub: "Man o' war, jellyfish or stingrays" },
  { key: 'seaweed', title: 'Seaweed clears', sub: 'Drops to light at a saved beach' },
  { key: 'water', title: 'Water quality advisory', sub: 'Issued or lifted by the state' },
  { key: 'tomorrow', title: 'Tomorrow looks like a Go', sub: 'Heads-up at 8 PM the night before' },
  { key: 'everyFlag', title: 'Every flag change', sub: 'Can be a lot on windy days' },
] as const;

type Prefs = Record<(typeof OPTIONS)[number]['key'], boolean>;
const DEFAULT_PREFS: Prefs = { purple: true, seaweed: true, water: true, tomorrow: true, everyFlag: false };

export function Alerts(props: { conditions: Conditions; saved: string[]; onAdd: () => void }) {
  const [prefs, setPrefs] = useStored<Prefs>(KEYS.alerts, DEFAULT_PREFS);
  const changes = readStored<{ beachId: string; from: Verdict; to: Verdict; at: number }[]>(KEYS.changes, []);

  return (
    <div className="stack">
      <div>
        <h1 className="page-title">Alerts</h1>
        <p className="muted lead">Flagline only pings you when something changes at a beach you saved.</p>
      </div>

      <div className="chip-row">
        {props.saved.map((id) => (
          <a key={id} className="beach-chip" href={`#/beach/${id}`}>
            {beachById(id).name}
          </a>
        ))}
        <button className="icon-button dashed" onClick={props.onAdd} aria-label="Save another beach">
          <PlusIcon />
        </button>
      </div>

      <section className="card list-card">
        <h2 className="list-title">Your beaches right now</h2>
        {props.saved.length === 0 && <p className="fine pad">Save a beach with the star on its page.</p>}
        {props.saved.map((id, i) => {
          const c = props.conditions.beaches[id];
          return (
            <a key={id} href={`#/beach/${id}`} className={i === props.saved.length - 1 ? 'row last' : 'row'}>
              <span className="row-main">
                <span className="row-title">{beachById(id).name}</span>
                <span className="row-sub">{c.result.summary}</span>
              </span>
              <VerdictChip verdict={c.result.verdict} />
            </a>
          );
        })}
      </section>

      <section className="card list-card">
        <h2 className="list-title">Tell me when</h2>
        {OPTIONS.map((o, i) => (
          <div key={o.key} className={i === OPTIONS.length - 1 ? 'toggle-row last' : 'toggle-row'}>
            <div className="row-main">
              <span className="row-title">{o.title}</span>
              <span className="row-sub">{o.sub}</span>
            </div>
            <button
              className="switch"
              role="switch"
              aria-checked={prefs[o.key]}
              aria-label={o.title}
              onClick={() => setPrefs((p) => ({ ...p, [o.key]: !p[o.key] }))}
            >
              <span className="switch-track">
                <span className="switch-knob" />
              </span>
            </button>
          </div>
        ))}
      </section>

      <section>
        <h2 className="section-label">Changes since you last looked</h2>
        {changes.length === 0 ? (
          <p className="fine">Nothing yet. Each time you open Flagline it compares your saved beaches with your last visit.</p>
        ) : (
          <div className="feed">
            {changes.map((ch) => (
              <div key={`${ch.beachId}-${ch.at}`} className="feed-item">
                <span className={`pin-dot dot-${ch.to}`} aria-hidden="true" />
                <div>
                  <div className="row-title">
                    {beachById(ch.beachId).shortName}: {VERDICT_WORD[ch.from]} → {VERDICT_WORD[ch.to]}
                  </div>
                  <div className="row-sub">{relativeStamp(ch.at)}</div>
                </div>
              </div>
            ))}
          </div>
        )}
        <p className="fine">Push notifications need a server, which this concept build doesn't have yet. Your choices are saved on this device.</p>
      </section>
    </div>
  );
}
