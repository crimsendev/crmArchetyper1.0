# Archetyper: setup and datasets

The bundled dataset is fictional. It is not FC 27 data and cannot produce game-accurate recommendations. No verified, reusable FC 27 Player Career cost dataset has been established.

## Run

With Node.js installed, run `npm install`, then `npm run dev` from this folder. Open the address printed by Vite. Run `npm test` and `npm run build` for tests and a production build. Inputs and imported datasets are saved in the browser.

## Add your own dataset

Open **Manage dataset**, edit the JSON or import a JSON file, and select **Validate & Apply Dataset**. Export the active dataset as a starting point. Record data from the same FC 27 Player Career patch: archetype starting stats, actual caps, and the AP cost of every consecutive upgrade. An incomplete list of steps must not be represented as a lower cap. Confirm thresholds and resolve conflicts against the game before using results.

The top-level object contains `version` (1), `name`, `game`, `mode`, `patch`, `source`, `confidence`, `coverage`, and `archetypes`. `coverage` should identify missing archetypes: results are best only among those included. Each archetype has `name`, `attributes`, and optionally `stars`. Every one of the 29 attribute names shown in the demo is required. Each entry is `{ "base": 60, "cap": 63, "costs": [1, 1, 2] }`: the three numbers are the incremental AP costs for 60→61, 61→62 and 62→63. The array length must equal `cap - base`. If a stat cannot be raised, use equal `base` and `cap` and an empty array.

`stars`, if supplied, contains both `Skill Moves` and `Weak Foot` with the same format, using star values 1–5. To ensure a fair comparison, star upgrades are excluded for every archetype if any archetype lacks star data. Never invent missing prices. Unmodeled height, weight, boosts and other game effects can change displayed values.

A possible FC 26 community source is [FC26 Player Career Build Planner](https://github.com/BJTaylor04/FC26-Player-Career-Builder), but its mode labeling is inconsistent, its data has known conflicts, and permission and provenance must be confirmed before reuse. FC 26 costs must not be presented as FC 27 costs.

## How recommendations work

Each build uses a fixed priority profile, documented in `src/optimizer.ts`, applied consistently to final stats for every included archetype. Higher ratings have diminishing returns, encouraging a spread of useful stats; stars have separate heuristic weights. An exact multiple-choice dynamic program finds the highest score possible within the AP budget, including prerequisite upgrade steps. Ties prefer less AP, then the first listed archetype. The result is optimal for these chosen scoring rules and supplied data, not a proven measure of gameplay performance or an official EA formula. Only the listed archetypes are compared.

The dashboard ranks the included archetypes using that same scoring method; select an alternative to inspect its allocation. The six attribute overview values are rounded, unweighted averages of the attributes in each group, not official in-game category or overall ratings. Changing the profile, budget or dataset clears the displayed results until a new build is generated.

This is an independent fan project and is not affiliated with EA.
