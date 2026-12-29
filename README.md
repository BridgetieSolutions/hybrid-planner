# Hybrid Planner

Phone-first planner that ties running, lifting, fueling and supplements to one schedule.

| | |
|---|---|
| **Lane** | Internal Products / Apps |
| **Live** | https://planner.bridgetie.com |
| **Stack** | React, TypeScript, Tailwind, Vite, installable web app (PWA) |
| **Run locally** | `npm install`, then `npm run dev` |
| **Status** | Active |

A Bridgetie Solutions, LLC project.

## Reusable parts
| Part | Where |
|---|---|
| Storage with a swappable sync adapter | `src/storage/`, `src/state/store.ts` |
| JSON backup and restore | `exportJson`, `parseBackup` in `src/state/planner.ts` |
| Bottom sheet, segmented control, checkboxes, toast with undo | `src/ui/kit.tsx`, `src/App.tsx` |
| Offline service worker and manifest | `public/` |
| Test, build and publish workflow | `.github/workflows/deploy.yml` |

## Put it on your iPhone with its own icon
Every push to `main` runs the tests and publishes to GitHub Pages (Settings > Pages > Source: GitHub Actions).
Open the published address in Safari, tap Share, then Add to Home Screen. It opens full screen and works offline.
Data stays on that phone, so export a backup from Foods > Settings.

## Work on the code
    npm install
    npm run dev      # local app
    npm test         # rule engine, scheduling, grocery, supplement tests
    npm run build    # output in dist/

## Where things live
| File | What |
|---|---|
| `src/domain/fuelRules.ts` | Every fueling threshold, in one object. Tweak here. |
| `src/domain/programRules.ts` | Every training threshold: goals, events, blocks, weekly set ranges, effort, deloads. |
| `src/domain/exercises.ts` | Exercise library, one line per lift. |
| `src/domain/program.ts` | Builds a program from the setup answers and works out each week. |
| `src/domain/portions.ts`, `nutrition.ts` | Suggested portions and the food table behind them. |
| `src/domain/stats.ts` | Stats screen: every calculation, insight and threshold. |
| `src/domain/moves.ts` | Exercise demos: the poses each figure moves through, and a one-line tip per exercise. Drawn by `src/ui/figure.tsx`. |
| `src/domain/shopping.ts` | Grocery list: turns portions into what to buy, by store section. |
| `src/domain/send.ts` | Opens Grok Bot, ChatGPT, Claude and others with the grocery list filled in. |
| `src/ui/guide.tsx` | "How this app works": the weekly routine and tips by topic. Update it when features change. |
| `src/domain/share.ts` | Packs a workout into a link and safely reads one back. |
| `src/domain/loads.ts` | Weight suggestions from logged sets and one-rep maxes, including the rough shares used for similar lifts. |
| `src/domain/engine.ts` | `computeDayNutrition(todaySessions, tomorrowSessions)` |
| `src/domain/supplements.ts` | Dose timing |
| `src/domain/defaults.ts` | Default week, session targets, food bank, Momentous catalog |
| `src/state/planner.ts` | Move, swap, fills, combos, grocery, backup (pure functions) |
| `src/storage/` | Browser storage plus `RemoteAdapter` |

## Adding Supabase later
Write one class that implements `RemoteAdapter` in `src/storage/types.ts` (`subscribe` and `save`), backed by a table of
`user_id, key, rev, value`. Return it from `connect()` in `src/state/store.ts`. No screens change.
