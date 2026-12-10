import type { DemoKind, Source } from '../lib/conditions';
import { UV_MAYBE } from '../lib/verdict';
import { BackIcon } from '../components/Icons';
import { SourceTag, VerdictChip } from '../components/ui';

const SOURCES: { title: string; source: Source; text: string; link?: string; linkText?: string }[] = [
  {
    title: 'Rip current risk and surf',
    source: 'live',
    text: 'From the surf zone forecast that the National Weather Service in Miami issues for Palm Beach, Broward and Miami-Dade beaches.',
    link: 'https://www.weather.gov/beach/mfl',
    linkText: 'NWS Miami beach forecast',
  },
  { title: 'Beach alerts', source: 'live', text: 'Active NWS alerts for the same coastal zones, like a Rip Current Statement.', link: 'https://www.weather.gov/mfl/', linkText: 'NWS Miami' },
  {
    title: 'UV, air temperature, wind, waves, water temperature',
    source: 'live',
    text: 'Hourly forecasts for each beach from Open-Meteo. Waves are modeled a few miles offshore.',
    link: 'https://open-meteo.com/',
    linkText: 'Open-Meteo',
  },
  {
    title: 'Lifeguard flag',
    source: 'estimated',
    text: "We haven't found a public feed of flag status. Flagline shows the flag that usually matches the NWS rip risk, and an estimate never decides a Skip on its own.",
  },
  {
    title: 'Seaweed',
    source: 'sample',
    text: 'A placeholder until a feed is connected. USF publishes a monthly regional outlook and near-real-time maps.',
    link: 'https://optics.marine.usf.edu/projects/saws.html',
    linkText: 'USF Sargassum Watch',
  },
  {
    title: 'Water quality',
    source: 'sample',
    text: 'A placeholder until a feed is connected. The Florida Department of Health tests beach water for enterococci bacteria.',
    link: 'https://www.floridahealth.gov/environmental-health/beach-water-quality/index.html',
    linkText: 'Florida Healthy Beaches',
  },
];

export function About(props: { demo: DemoKind | null; onDemo: (kind: DemoKind | null) => void }) {
  const modes: { label: string; value: DemoKind | null }[] = [
    { label: 'Live', value: null },
    { label: 'Go', value: 'go' },
    { label: 'Maybe', value: 'maybe' },
    { label: 'Skip', value: 'skip' },
  ];
  return (
    <div className="stack">
      <header className="top">
        <a className="icon-button" href="#/" aria-label="Back to today">
          <BackIcon />
        </a>
      </header>

      <div>
        <h1 className="page-title">About Flagline</h1>
        <p className="muted lead">
          Flagline answers one question for South Florida locals: should I go to the beach right now? It reads public beach data and returns one
          word, with the reasons one tap away.
        </p>
      </div>

      <section className="card">
        <h2 className="card-title">Data mode</h2>
        <p className="fine">See every state of the app, whatever today's weather is doing.</p>
        <div className="segmented wide" role="group" aria-label="Data mode">
          {modes.map((m) => (
            <button key={m.label} aria-pressed={props.demo === m.value} onClick={() => props.onDemo(m.value)}>
              {m.label}
            </button>
          ))}
        </div>
      </section>

      <section className="card list-card">
        <h2 className="list-title">How the verdict works</h2>
        <div className="rule-row">
          <VerdictChip verdict="skip" />
          <span>A red or double red flag, or a water-quality advisory.</span>
        </div>
        <div className="rule-row">
          <VerdictChip verdict="maybe" />
          <span>High rip current risk, a purple flag, heavy seaweed, or UV of {UV_MAYBE} or more. Fine for the sand, think twice about the water.</span>
        </div>
        <div className="rule-row last">
          <VerdictChip verdict="go" />
          <span>None of the above. Swim near a lifeguard, like always.</span>
        </div>
      </section>

      <section className="card list-card">
        <h2 className="list-title">Where the data comes from</h2>
        {SOURCES.map((s, i) => (
          <div key={s.title} className={i === SOURCES.length - 1 ? 'source-row last' : 'source-row'}>
            <div className="source-head">
              <span className="row-title">{s.title}</span>
              <SourceTag source={s.source} />
            </div>
            <p className="row-sub">
              {s.text}{' '}
              {s.link && (
                <a href={s.link} target="_blank" rel="noreferrer">
                  {s.linkText}
                </a>
              )}
            </p>
          </div>
        ))}
      </section>

      <p className="fine">
        Flagline is a design concept by{' '}
        <a href="https://hampledesignhouse.com" target="_blank" rel="noreferrer">
          Hample Design House
        </a>
        , not a safety service. Always follow lifeguard flags and instructions. The code is on{' '}
        <a href="https://github.com/nightschuy/flagline" target="_blank" rel="noreferrer">
          GitHub
        </a>
        .
      </p>
    </div>
  );
}
