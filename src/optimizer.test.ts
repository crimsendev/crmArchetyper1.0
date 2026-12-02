import { describe, expect, it } from "vitest";
import { ATTRIBUTES, demo, parseDataset, type Archetype, type Dataset, type Upgrade } from "./data";
import { optimize, optimizeAll } from "./optimizer";

function fixture(): Dataset {
  const attributes: Record<string, Upgrade> = Object.fromEntries(ATTRIBUTES.map(name => [name, { base: 60, cap: 60, costs: [] }]));
  attributes["Ball Control"] = { base: 60, cap: 62, costs: [2, 1] };
  attributes.Dribbling = { base: 60, cap: 61, costs: [2] };
  return {
    version: 1, name: "test", game: "test", mode: "test", patch: "test", source: "test",
    confidence: "test", coverage: "test", archetypes: [{ name: "A", attributes }],
  };
}

describe("dataset validation", () => {
  it("accepts complete data and rejects incomplete or invalid costs", () => {
    const data = fixture();
    expect(parseDataset(JSON.stringify(data))).toEqual(data);
    data.archetypes[0].attributes["Ball Control"].costs.pop();
    expect(() => parseDataset(JSON.stringify(data))).toThrow("one cost per step");
    data.archetypes[0].attributes["Ball Control"].costs = [2, 0];
    expect(() => parseDataset(JSON.stringify(data))).toThrow("positive integer");
  });
  it("rejects missing stats, unknown names and invalid stars", () => {
    const data = fixture();
    delete data.archetypes[0].attributes.Agility;
    expect(() => parseDataset(JSON.stringify(data))).toThrow("Agility");
    const other = fixture();
    other.archetypes[0].stars = { "Skill Moves": { base: 2, cap: 3, costs: [3] } };
    expect(() => parseDataset(JSON.stringify(other))).toThrow("Weak Foot");
  });
});

describe("optimizer", () => {
  it("matches exhaustive allocations for each small budget, including a non-greedy choice", () => {
    const data = fixture();
    const weight = 10;
    const score = (rating: number) => weight * rating * (200 - rating);
    for (let budget = 0; budget <= 5; budget++) {
      const candidates = [0, 1, 2].flatMap(a => [0, 1].map(b => ({
        spent: [0, 2, 3][a] + [0, 2][b],
        score: score(60 + a) + score(60 + b),
        a, b,
      }))).filter(x => x.spent <= budget).sort((a, b) => b.score - a.score || a.spent - b.spent);
      const result = optimize(data, "dribbler", budget);
      const best = candidates[0];
      expect(result.spent).toBe(best.spent);
      expect(result.rows.find(r => r.name === "Ball Control")!.final).toBe(60 + best.a);
      expect(result.rows.find(r => r.name === "Dribbling")!.final).toBe(60 + best.b);
    }
    expect(optimize(data, "dribbler", 3).rows.find(r => r.name === "Ball Control")!.final).toBe(62);
  });
  it("compares baseline and upgrade costs across archetypes and respects budget", () => {
    const data = fixture();
    const b: Archetype = structuredClone(data.archetypes[0]);
    b.name = "B";
    b.attributes["Ball Control"] = { base: 61, cap: 61, costs: [] };
    b.attributes.Dribbling = { base: 60, cap: 61, costs: [100] };
    data.archetypes.push(b);
    expect(optimize(data, "dribbler", 0).archetype).toBe("B");
    expect(optimize(data, "dribbler", 5).archetype).toBe("A");
    expect(optimize(data, "dribbler", 5).spent).toBeLessThanOrEqual(5);
  });
  it("includes stars only when every candidate has complete star data", () => {
    const data = structuredClone(demo);
    expect(optimize(data, "dribbler", 20).starsIncluded).toBe(true);
    delete data.archetypes[0].stars;
    const results = optimizeAll(data, "dribbler", 20);
    expect(results.every(result => !result.starsIncluded)).toBe(true);
    expect(results.every(result => !result.rows.some(row => row.star))).toBe(true);
  });
  it("returns all optimized archetypes in rank order, preserving dataset order on ties", () => {
    const data = fixture();
    const same = structuredClone(data.archetypes[0]);
    same.name = "B";
    data.archetypes.push(same);
    expect(optimizeAll(data, "dribbler", 3).map(result => result.archetype)).toEqual(["A", "B"]);
    data.archetypes[1].attributes.Dribbling.base = 61;
    data.archetypes[1].attributes.Dribbling.cap = 61;
    data.archetypes[1].attributes.Dribbling.costs = [];
    const results = optimizeAll(data, "dribbler", 0);
    expect(results.map(result => result.archetype)).toEqual(["B", "A"]);
    expect(results[0]).toEqual(optimize(data, "dribbler", 0));
    expect(results.every(result => result.compared.join(",") === "A,B")).toBe(true);
  });
  it("rejects invalid budgets", () => {
    for (const budget of [-1, 1.5, 2001, NaN]) expect(() => optimize(fixture(), "defender", budget)).toThrow("AP");
  });
});
