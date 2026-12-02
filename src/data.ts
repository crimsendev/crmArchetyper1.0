export const GROUPS = {
  Dribbling: ["Agility", "Balance", "Reactions", "Ball Control", "Dribbling", "Composure"],
  Shooting: ["Attacking Positioning", "Finishing", "Shot Power", "Long Shots", "Volleys", "Penalties"],
  Passing: ["Vision", "Crossing", "Free Kick Accuracy", "Short Passing", "Long Passing", "Curve"],
  Defending: ["Interceptions", "Heading Accuracy", "Defensive Awareness", "Standing Tackle", "Sliding Tackle"],
  Pace: ["Acceleration", "Sprint Speed"],
  Physical: ["Jumping", "Strength", "Stamina", "Aggression"],
} as const;

export const ATTRIBUTES: readonly string[] = Object.values(GROUPS).flat();
export const STARS = ["Skill Moves", "Weak Foot"] as const;

export type Upgrade = { base: number; cap: number; costs: number[] };
export type Archetype = { name: string; attributes: Record<string, Upgrade>; stars?: Record<string, Upgrade> };
export type Dataset = {
  version: 1;
  name: string;
  game: string;
  mode: string;
  patch: string;
  source: string;
  confidence: string;
  coverage: string;
  archetypes: Archetype[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateUpgrade(value: unknown, label: string, star: boolean): Upgrade {
  if (!isRecord(value) || !Number.isInteger(value.base) || !Number.isInteger(value.cap) || !Array.isArray(value.costs)) {
    throw new Error(`${label}: provide integer base and cap values and an array of per-step costs.`);
  }
  const base = value.base as number;
  const cap = value.cap as number;
  const max = star ? 5 : 99;
  if (base < 1 || cap < base || cap > max || value.costs.length !== cap - base) {
    throw new Error(`${label}: use 1–${max}, with exactly one cost per step from base to cap.`);
  }
  if (!value.costs.every(cost => Number.isSafeInteger(cost) && cost > 0 && cost <= 10000)) {
    throw new Error(`${label}: each transition cost must be a positive integer no greater than 10000.`);
  }
  return { base, cap, costs: value.costs as number[] };
}

export function parseDataset(text: string): Dataset {
  let value: unknown;
  try { value = JSON.parse(text); } catch { throw new Error("Dataset is not valid JSON."); }
  if (!isRecord(value) || value.version !== 1) throw new Error("Dataset must be an object with version 1.");
  for (const field of ["name", "game", "mode", "patch", "source", "confidence", "coverage"]) {
    if (typeof value[field] !== "string" || !(value[field] as string).trim()) {
      throw new Error(`Dataset needs a non-empty ${field}.`);
    }
  }
  if (!Array.isArray(value.archetypes) || value.archetypes.length < 1 || value.archetypes.length > 30) {
    throw new Error("Provide between 1 and 30 archetypes.");
  }
  const names = new Set<string>();
  const archetypes = value.archetypes.map((item: unknown, index: number): Archetype => {
    if (!isRecord(item) || typeof item.name !== "string" || !item.name.trim() || !isRecord(item.attributes)) {
      throw new Error(`Archetype ${index + 1}: provide a name and attributes.`);
    }
    const name = item.name.trim();
    if (names.has(name.toLowerCase())) throw new Error(`Duplicate archetype: ${name}.`);
    names.add(name.toLowerCase());
    const attributes: Record<string, Upgrade> = {};
    for (const attr of ATTRIBUTES) attributes[attr] = validateUpgrade(item.attributes[attr], `${name} / ${attr}`, false);
    for (const key of Object.keys(item.attributes)) {
      if (!ATTRIBUTES.includes(key)) throw new Error(`${name}: unknown attribute "${key}".`);
    }
    let stars: Record<string, Upgrade> | undefined;
    if (item.stars !== undefined) {
      if (!isRecord(item.stars)) throw new Error(`${name}: stars must be an object.`);
      stars = {};
      for (const star of STARS) stars[star] = validateUpgrade(item.stars[star], `${name} / ${star}`, true);
      for (const key of Object.keys(item.stars)) {
        if (!(STARS as readonly string[]).includes(key)) throw new Error(`${name}: unknown star "${key}".`);
      }
    }
    return { name, attributes, stars };
  });
  return {
    version: 1, name: value.name as string, game: value.game as string, mode: value.mode as string,
    patch: value.patch as string, source: value.source as string, confidence: value.confidence as string,
    coverage: value.coverage as string, archetypes,
  };
}

// Spark - Dribbler build dataset
export const demo: Dataset = {
  version: 1,
  name: "Spark Build",
  game: "FC 27",
  mode: "Player Career",
  patch: "Current",
  source: "Custom Build",
  confidence: "Complete",
  coverage: "Dribbler archetype optimized for agility and ball control.",
  archetypes: [
    {
      name: "Spark",
      attributes: Object.fromEntries([
        ["Agility", { base: 75, cap: 85, costs: [5, 10, 15, 20, 25, 30, 35, 40, 45, 50] }],
        ["Balance", { base: 75, cap: 75, costs: [] }],
        ["Reactions", { base: 80, cap: 82, costs: [10, 20] }],
        ["Ball Control", { base: 75, cap: 78, costs: [15, 20, 25] }],
        ["Dribbling", { base: 75, cap: 80, costs: [10, 15, 20, 25, 30] }],
        ["Composure", { base: 72, cap: 72, costs: [] }],
        ["Attacking Positioning", { base: 70, cap: 75, costs: [10, 15, 20, 25, 30] }],
        ["Finishing", { base: 70, cap: 75, costs: [10, 15, 20, 25, 30] }],
        ["Shot Power", { base: 70, cap: 75, costs: [10, 15, 20, 25, 30] }],
        ["Long Shots", { base: 70, cap: 75, costs: [10, 15, 20, 25, 30] }],
        ["Volleys", { base: 70, cap: 75, costs: [10, 15, 20, 25, 30] }],
        ["Penalties", { base: 70, cap: 75, costs: [10, 15, 20, 25, 30] }],
        ["Vision", { base: 70, cap: 75, costs: [10, 15, 20, 25, 30] }],
        ["Crossing", { base: 70, cap: 75, costs: [10, 15, 20, 25, 30] }],
        ["Free Kick Accuracy", { base: 70, cap: 75, costs: [10, 15, 20, 25, 30] }],
        ["Short Passing", { base: 70, cap: 75, costs: [10, 15, 20, 25, 30] }],
        ["Long Passing", { base: 70, cap: 75, costs: [10, 15, 20, 25, 30] }],
        ["Curve", { base: 70, cap: 75, costs: [10, 15, 20, 25, 30] }],
        ["Interceptions", { base: 60, cap: 65, costs: [10, 15, 20, 25, 30] }],
        ["Heading Accuracy", { base: 60, cap: 65, costs: [10, 15, 20, 25, 30] }],
        ["Defensive Awareness", { base: 60, cap: 65, costs: [10, 15, 20, 25, 30] }],
        ["Standing Tackle", { base: 60, cap: 65, costs: [10, 15, 20, 25, 30] }],
        ["Sliding Tackle", { base: 60, cap: 65, costs: [10, 15, 20, 25, 30] }],
        ["Acceleration", { base: 75, cap: 75, costs: [] }],
        ["Sprint Speed", { base: 75, cap: 75, costs: [] }],
        ["Jumping", { base: 70, cap: 75, costs: [10, 15, 20, 25, 30] }],
        ["Strength", { base: 70, cap: 75, costs: [10, 15, 20, 25, 30] }],
        ["Stamina", { base: 65, cap: 70, costs: [10, 15, 20, 25, 30] }],
        ["Aggression", { base: 70, cap: 75, costs: [10, 15, 20, 25, 30] }],
      ]),
      stars: { "Skill Moves": { base: 3, cap: 5, costs: [15, 25] }, "Weak Foot": { base: 3, cap: 5, costs: [15, 25] } },
    },
  ],
};
