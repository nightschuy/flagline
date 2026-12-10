import type { Conditions } from '../lib/conditions';
import { VERDICT_WORD } from '../lib/verdict';

/** A thin banner whenever what's on screen isn't fully live. */
export function DataNotice({ conditions, fallback }: { conditions: Conditions; fallback?: boolean }) {
  if (fallback) {
    return (
      <div className="notice notice-warn" role="status">
        Couldn't reach the live forecasts, so this is demo data. <a href="#/about">About the data</a>
      </div>
    );
  }
  if (conditions.kind === 'demo') {
    return (
      <div className="notice" role="status">
        Demo: a sample {VERDICT_WORD[conditions.demo ?? 'go']} day. <a href="#/about">Switch to live</a>
      </div>
    );
  }
  if (conditions.problems.length) {
    return (
      <div className="notice notice-warn" role="status">
        {conditions.problems.join(' and ')} didn't load, so some numbers are from your last visit.
      </div>
    );
  }
  return null;
}
