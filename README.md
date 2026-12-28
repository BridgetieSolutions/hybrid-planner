# Hybrid training planner

Training blocks, lifting, running, fueling and supplements in one phone-first app. React, TypeScript, Tailwind, Vite.

## Put it on your iPhone with its own icon
Every push to `main` runs the tests and publishes to GitHub Pages (Settings > Pages > Source: GitHub Actions).
Open the published address in Safari, tap Share, then Add to Home Screen. It opens full screen and works offline.
Data stays on that phone, so export a backup from Foods > Backup.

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
| `src/domain/loads.ts` | Weight suggestions from logged sets. |
| `src/domain/engine.ts` | `computeDayNutrition(todaySessions, tomorrowSessions)` |
| `src/domain/supplements.ts` | Dose timing |
| `src/domain/defaults.ts` | Default week, session targets, food bank, Momentous catalog |
| `src/state/planner.ts` | Move, swap, fills, combos, grocery, backup (pure functions) |
| `src/storage/` | Browser storage plus `RemoteAdapter` |

## Adding Supabase later
Write one class that implements `RemoteAdapter` in `src/storage/types.ts` (`subscribe` and `save`), backed by a table of
`user_id, key, rev, value`. Return it from `connect()` in `src/state/store.ts`. No screens change.
