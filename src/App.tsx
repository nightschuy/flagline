import { useCallback, useState } from 'react';
import { BEACHES, beachById, DEFAULT_BEACH_ID, milesBetween } from './data/beaches';
import type { DemoKind } from './lib/conditions';
import { useRoute } from './lib/router';
import { KEYS, useStored } from './lib/store';
import { useConditions } from './lib/useConditions';
import { BeachPicker, TabBar } from './components/ui';
import { Logo } from './components/Icons';
import { Today } from './screens/Today';
import { Beach } from './screens/Beach';
import { MapScreen } from './screens/MapScreen';
import { Alerts } from './screens/Alerts';
import { About } from './screens/About';

function readDemoParam(): DemoKind | null {
  const v = new URLSearchParams(window.location.search).get('demo');
  return v === 'go' || v === 'maybe' || v === 'skip' ? v : null;
}

export default function App() {
  const route = useRoute();
  const [homeId, setHomeId] = useStored<string>(KEYS.home, DEFAULT_BEACH_ID);
  const [saved, setSaved] = useStored<string[]>(KEYS.saved, ['lbts', 'pompano']);
  const [demo, setDemoState] = useState<DemoKind | null>(readDemoParam);
  const [picker, setPicker] = useState<null | 'home' | 'save'>(null);
  const [origin, setOrigin] = useState<{ lat: number; lon: number } | null>(null);
  const [locating, setLocating] = useState(false);

  const { conditions, loading, refresh, fallback } = useConditions(demo, beachById(homeId).id, saved);

  const setDemo = useCallback((kind: DemoKind | null) => {
    setDemoState(kind);
    const url = new URL(window.location.href);
    if (kind) url.searchParams.set('demo', kind);
    else url.searchParams.delete('demo');
    window.history.replaceState(null, '', url);
  }, []);

  const locate = useCallback(() => {
    if (!('geolocation' in navigator)) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const here = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        setOrigin(here);
        setLocating(false);
        // Only adopt the nearest beach as home if the person is actually near one.
        const nearest = [...BEACHES].sort((a, b) => milesBetween(here, a) - milesBetween(here, b))[0];
        if (milesBetween(here, nearest) < 15) setHomeId(nearest.id);
      },
      () => setLocating(false),
      { timeout: 10000, maximumAge: 10 * 60 * 1000 },
    );
  }, [setHomeId]);

  const toggleSave = (id: string) => setSaved((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  let screen = null;
  if (!conditions) {
    screen = (
      <div className="loading" role="status">
        <Logo size={40} />
        <p>Checking the beach…</p>
      </div>
    );
  } else if (route.name === 'beach') {
    screen = <Beach id={route.id} conditions={conditions} saved={saved} onToggleSave={toggleSave} fallback={fallback} />;
  } else if (route.name === 'map') {
    screen = <MapScreen conditions={conditions} homeId={homeId} origin={origin} onLocate={locate} locating={locating} fallback={fallback} />;
  } else if (route.name === 'alerts') {
    screen = <Alerts conditions={conditions} saved={saved} onAdd={() => setPicker('save')} />;
  } else if (route.name === 'about') {
    screen = <About demo={demo} onDemo={setDemo} />;
  } else {
    screen = (
      <Today conditions={conditions} homeId={homeId} onOpenPicker={() => setPicker('home')} loading={loading} onRefresh={refresh} fallback={fallback} />
    );
  }

  return (
    <div className="shell">
      <aside className="intro" aria-label="About this project">
        <div className="intro-brand">
          <Logo />
          <span>Flagline</span>
        </div>
        <p className="intro-title">Should I go to the beach right now?</p>
        <p className="intro-text">
          One word for South Florida beaches: Go, Maybe or Skip. Built from NWS surf forecasts, UV and wave data. Open it on your phone and add it
          to your home screen.
        </p>
        <div className="intro-demo">
          <span className="intro-label">See every state</span>
          <div className="segmented" role="group" aria-label="Data mode">
            {([null, 'go', 'maybe', 'skip'] as (DemoKind | null)[]).map((k) => (
              <button key={k ?? 'live'} aria-pressed={demo === k} onClick={() => setDemo(k)}>
                {k ? k[0].toUpperCase() + k.slice(1) : 'Live'}
              </button>
            ))}
          </div>
        </div>
        <p className="intro-credit">
          A concept by <a href="https://hampledesignhouse.com">Hample Design House</a> ·{' '}
          <a href="https://github.com/nightschuy/flagline">Code on GitHub</a>
        </p>
      </aside>

      <div className="app">
        <main className="screen">{screen}</main>
        <TabBar current={route.name} />
      </div>

      <BeachPicker
        open={picker !== null}
        onClose={() => setPicker(null)}
        onPick={(id) => {
          if (picker === 'save') setSaved((s) => (s.includes(id) ? s : [...s, id]));
          else setHomeId(id);
          setPicker(null);
        }}
        conditions={conditions}
        currentId={homeId}
        origin={origin}
        onLocate={locate}
        locating={locating}
      />
    </div>
  );
}
