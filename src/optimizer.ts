import { ATTRIBUTES, STARS, type Archetype, type Dataset, type Upgrade } from "./data";

export const BUILDS = {
  dribbler: {
    title: "Dribbler", subtitle: "Quick feet. Close control.",
    description: "Burst past defenders with pace, agility, ball control and dribbling.",
    weights: { "Ball Control": 10, Dribbling: 10, Agility: 9, Acceleration: 9, "Sprint Speed": 8, Balance: 8, Composure: 5, Reactions: 5, "Skill Moves": 6, "Weak Foot": 2 },
  },
  midfield: {
    title: "Midfield Dominator", subtitle: "Own the middle.",
    description: "Protect possession, win the ball and pick out long passes.",
    weights: { "Ball Control": 9, "Long Passing": 9, Strength: 8, Composure: 8, "Short Passing": 8, Vision: 8, Stamina: 7, Interceptions: 7, "Defensive Awareness": 7, "Standing Tackle": 6, Balance: 6, Reactions: 6, Aggression: 5, "Weak Foot": 3, "Skill Moves": 2 },
  },
  defender: {
    title: "Full Blocker", subtitle: "Nothing gets through.",
    description: "Read the game, win challenges and shut down attacks.",
    weights: { Interceptions: 10, "Defensive Awareness": 10, "Standing Tackle": 10, "Sliding Tackle": 9, Strength: 9, Aggression: 7, "Heading Accuracy": 7, Jumping: 6, Reactions: 6, "Sprint Speed": 5, Stamina: 5, Acceleration: 5, "Weak Foot": 2, "Skill Moves": 1 },
  },
} as const;
export type BuildId = keyof typeof BUILDS;
export type Row = { name: string; base: number; final: number; cost: number; star: boolean };
export type Result = { archetype: string; score: number; spent: number; rows: Row[]; compared: string[]; starsIncluded: boolean };

// Diminishing rewards for high ratings encourage balanced builds. Scores compare final ratings,
// not merely upgrades, so a strong baseline is included when choosing an archetype.
function score(name: string, final: number, weights: Record<string, number>, star: boolean): number {
  const weight = weights[name] ?? 1;
  return star ? weight * final * 1000 : weight * final * (200 - final);
}

function solve(archetype: Archetype, build: BuildId, budget: number, includeStars: boolean): Result {
  const weights: Record<string, number> = BUILDS[build].weights;
  const entries: { name: string; upgrade: Upgrade; star: boolean }[] = ATTRIBUTES.map(name => ({
    name, upgrade: archetype.attributes[name], star: false,
  }));
  if (includeStars && archetype.stars) {
    for (const name of STARS) entries.push({ name, upgrade: archetype.stars[name], star: true });
  }
  type State = { score: number; rows: Row[] };
  let states: (State | undefined)[] = Array(budget + 1);
  states[0] = { score: 0, rows: [] };
  for (const { name, upgrade, star } of entries) {
    const options: Row[] = [{ name, base: upgrade.base, final: upgrade.base, cost: 0, star }];
    let cost = 0;
    for (let i = 0; i < upgrade.costs.length; i++) {
      cost += upgrade.costs[i];
      if (cost > budget) break;
      options.push({ name, base: upgrade.base, final: upgrade.base + i + 1, cost, star });
    }
    const next: (State | undefined)[] = Array(budget + 1);
    for (let spent = 0; spent <= budget; spent++) {
      const state = states[spent];
      if (!state) continue;
      for (const option of options) {
        const total = spent + option.cost;
        if (total > budget) break;
        const candidate = state.score + score(name, option.final, weights, star);
        if (!next[total] || candidate > next[total]!.score) {
          next[total] = { score: candidate, rows: [...state.rows, option] };
        }
      }
    }
    states = next;
  }
  let best = states[0]!;
  let spent = 0;
  for (let i = 1; i <= budget; i++) {
    const state = states[i];
    if (state && state.score > best.score) { best = state; spent = i; }
  }
  return { archetype: archetype.name, score: best.score, spent, rows: best.rows, compared: [], starsIncluded: includeStars };
}

export function optimizeAll(data: Dataset, build: BuildId, budget: number): Result[] {
  if (!Number.isSafeInteger(budget) || budget < 0 || budget > 2000) throw new Error("AP must be a whole number between 0 and 2000.");
  const includeStars = data.archetypes.every(a => a.stars !== undefined);
  if (!data.archetypes.length) throw new Error("The dataset has no archetypes.");
  const compared = data.archetypes.map(a => a.name);
  return data.archetypes.map(archetype => ({ ...solve(archetype, build, budget, includeStars), compared }))
    .sort((a, b) => b.score - a.score || a.spent - b.spent);
}

export function optimize(data: Dataset, build: BuildId, budget: number): Result {
  return optimizeAll(data, build, budget)[0];
}
