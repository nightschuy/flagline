# Flagline

**Should I go to the beach right now?** Flagline answers in one word for South Florida beaches: **Go**, **Maybe** or **Skip**, with the reasons one tap away.

**Live app:** https://nightschuy.github.io/flagline/ (works best on a phone; add it to your home screen)

A product design concept by [Hample Design House](https://hampledesignhouse.com), built out as a working web app.

![Flagline screens: Today, Beach detail, Map and Alerts](docs/screens.png)

## How the verdict works

Skip is checked first, then Maybe. If neither applies, the answer is Go.

| Verdict | Triggered by |
| --- | --- |
| Skip | A red or double red flag, or a water-quality advisory |
| Maybe | High rip current risk, a purple flag, heavy seaweed, or UV of 8 or more |
| Go | None of the above. Swim near a lifeguard, like always |

The rules live in [`src/lib/verdict.ts`](src/lib/verdict.ts) and are covered by tests. The same rules run hour by hour to find the day's best window.

## Where the data comes from

Every value in the app carries a tag that says how real it is.

| Signal | Tag | Source |
| --- | --- | --- |
| Rip current risk, surf height | Live | National Weather Service Miami [surf zone forecast](https://www.weather.gov/beach/mfl), parsed from the `SRF` product on [api.weather.gov](https://www.weather.gov/documentation/services-web-api) |
| Beach alerts | Live | Active NWS alerts for the Palm Beach, Broward and Miami-Dade coastal zones |
| UV, air temperature, wind | Live | [Open-Meteo](https://open-meteo.com/) forecast API |
| Waves, water temperature | Live | Open-Meteo marine API, sampled a few miles offshore |
| Lifeguard flag | Est. | No public feed found yet. Shows the flag that usually matches the NWS rip risk, and never decides a Skip |
| Seaweed | Sample | Placeholder until a feed is connected ([USF Sargassum Watch](https://optics.marine.usf.edu/projects/saws.html)) |
| Water quality | Sample | Placeholder until a feed is connected ([Florida Healthy Beaches](https://www.floridahealth.gov/environmental-health/beach-water-quality/index.html)) |

Both APIs are free, keyless and allow browser requests, so the app is fully static.

To see every state whatever the weather, use the demo switch on the About screen, or add `?demo=go`, `?demo=maybe` or `?demo=skip` to the URL.

## Run it

```bash
npm install
npm run dev      # local dev server
npm test         # parser and verdict tests
npm run build    # type-check and build to dist/
```

The site deploys to GitHub Pages from the `gh-pages` branch, which holds the contents of `dist/`.

## Built with

React, TypeScript and Vite. Type set in Bricolage Grotesque and Inter, self-hosted through Fontsource. No tracking, no accounts: saved beaches and alert choices stay in your browser.

## Disclaimer

Flagline is a design concept, not a safety service. Always follow lifeguard flags and instructions.
