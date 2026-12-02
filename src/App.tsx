import { useState } from "react";
import { ATTRIBUTES, demo, GROUPS, parseDataset, type Dataset } from "./data";
import { BUILDS, optimize, type BuildId, type Result } from "./optimizer";

const STORAGE = "archetyper-dataset-v1";
const INPUTS = "archetyper-inputs-v1";
const icons: Record<BuildId, string> = { dribbler: "↗", midfield: "✦", defender: "⬡" };

function initialData(): { dataset: Dataset; error: string } {
  try {
    const saved = localStorage.getItem(STORAGE);
    return { dataset: saved ? parseDataset(saved) : demo, error: "" };
  } catch {
    return { dataset: demo, error: "Could not read the saved dataset. The synthetic demo is loaded instead." };
  }
}

function initialInputs(): { build: BuildId; budget: string; error: string } {
  try {
    const raw = localStorage.getItem(INPUTS);
    if (raw) {
      const saved: unknown = JSON.parse(raw);
      if (typeof saved === "object" && saved !== null && "build" in saved && "budget" in saved &&
          typeof saved.build === "string" && Object.hasOwn(BUILDS, saved.build) && typeof saved.budget === "string") {
        return { build: saved.build as BuildId, budget: saved.budget, error: "" };
      }
      return { build: "dribbler", budget: "100", error: "Saved build settings were invalid and were not restored." };
    }
  } catch { return { build: "dribbler", budget: "100", error: "Could not read saved build settings." }; }
  return { build: "dribbler", budget: "100", error: "" };
}

export default function App() {
  const [initial] = useState(initialData);
  const [inputs] = useState(initialInputs);
  const [dataset, setDataset] = useState(initial.dataset);
  const [build, setBuild] = useState<BuildId>(inputs.build);
  const [budget, setBudget] = useState(inputs.budget);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState([initial.error, inputs.error].filter(Boolean).join(" "));
  const [editor, setEditor] = useState(JSON.stringify(initial.dataset, null, 2));
  const [dataOpen, setDataOpen] = useState(false);

  function save(key: string, value: string) {
    try { localStorage.setItem(key, value); }
    catch { setError("Browser storage is unavailable. Your changes will not persist after closing this page."); }
  }
  function changeInputs(nextBuild: BuildId, nextBudget: string) {
    setBuild(nextBuild); setBudget(nextBudget); setResult(null); setError("");
    save(INPUTS, JSON.stringify({ build: nextBuild, budget: nextBudget }));
  }
  function loadData(text: string) {
    try {
      const parsed = parseDataset(text);
      setDataset(parsed); setEditor(JSON.stringify(parsed, null, 2)); setResult(null); setError("");
      save(STORAGE, JSON.stringify(parsed));
    } catch (e) { setError(e instanceof Error ? e.message : "Could not read dataset."); }
  }
  function generate() {
    try {
      if (!/^\d+$/.test(budget)) throw new Error("Enter a whole number of AP between 0 and 2000.");
      const answer = optimize(dataset, build, Number(budget));
      setResult(answer); setError("");
    } catch (e) { setResult(null); setError(e instanceof Error ? e.message : "Could not generate this build."); }
  }
  function download() {
    const blob = new Blob([JSON.stringify(dataset, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = "archetyper-dataset.json"; link.click();
    URL.revokeObjectURL(url);
  }
  async function importFile(file: File | undefined) {
    if (!file) return;
    try { const text = await file.text(); setEditor(text); loadData(text); }
    catch { setError("Could not read the selected file."); }
  }

  const profile = BUILDS[build];
  return <div className="app">
    <header className="topbar">
      <a className="brand" href="#top"><span className="brand-mark">A<span>.</span></span><span>ARCHETYPER<small>PLAYER BUILD LAB</small></span></a>
      <span className="header-tag"><span className="live-dot" /> PLAYER CAREER <span className="tag-divider">/</span> BUILD GENERATOR</span>
      <button className="text-button" onClick={() => setDataOpen(!dataOpen)} aria-expanded={dataOpen}>DATASET <span>↗</span></button>
    </header>

    <main id="top">
      <section className="intro">
        <div className="eyebrow"><span className="dash" /> THE PLAYER CAREER BUILD GENERATOR</div>
        <h1>YOUR GAME.<br /><em>YOUR ARCHETYPE.</em></h1>
        <p>Pick your playstyle. Set your points. Build a player that plays your way.</p>
        <div className="intro-number">01<span> / </span>03</div>
      </section>

      <div className="content">
        <div className="section-heading">
          <div><span className="step">01 / PLAYSTYLE</span><h2>Choose your build<span>.</span></h2><p>What kind of player are you creating?</p></div>
          <span className="caption">SELECT ONE PROFILE</span>
        </div>
        <div className="cards" role="group" aria-label="Build selection">
          {(Object.keys(BUILDS) as BuildId[]).map((id, index) => {
            const item = BUILDS[id];
            return <button key={id} className={`build-card ${build === id ? "selected" : ""}`} onClick={() => changeInputs(id, budget)} aria-pressed={build === id}>
              <span className="card-top"><span className="card-icon">{icons[id]}</span><span className="card-index">0{index + 1} / 03</span></span>
              <span className="card-title">{item.title}</span><span className="card-subtitle">{item.subtitle}</span>
              <span className="card-description">{item.description}</span>
              <span className="card-footer">{build === id ? "SELECTED" : "SELECT BUILD"} <span>{build === id ? "●" : "↗"}</span></span>
            </button>;
          })}
        </div>

        <section className="budget-section">
          <div className="budget-copy"><span className="step">02 / ATTRIBUTE POINTS</span><h2>Set your budget<span>.</span></h2><p>Enter your total available AP after resetting your attributes.</p></div>
          <div className="budget-input"><label htmlFor="budget">AVAILABLE ATTRIBUTE POINTS</label><div className="input-wrap"><input id="budget" type="number" min="0" max="2000" step="1" value={budget} onChange={e => changeInputs(build, e.target.value)} /><span>AP</span></div><small>Whole numbers only · Maximum 2,000 AP</small></div>
        </section>

        <div className="dataset-strip">
          <span className="dataset-dot" /><div><strong>{dataset.name}</strong><span>{dataset.game} · {dataset.mode} · {dataset.patch}</span></div>
          <button onClick={() => setDataOpen(!dataOpen)} aria-expanded={dataOpen}>{dataOpen ? "CLOSE DATASET" : "MANAGE DATASET"} ↗</button>
        </div>
        <div className="notice">{dataset.confidence} — {dataset.coverage} Source: {dataset.source}</div>

        {dataOpen && <section className="data-panel">
          <div><span className="step">DATA / SOURCE</span><h2>Bring your own data<span>.</span></h2>
            <p>Use a complete, verified Player Career dataset. The example is fictional. Edit the JSON or import a file; each attribute needs a baseline, cap and one AP cost per upgrade step. See the README for the format.</p></div>
          <div className="data-actions">
            <label className="secondary file-label">IMPORT JSON<input type="file" accept=".json,application/json" onChange={e => { void importFile(e.target.files?.[0]); e.target.value = ""; }} /></label>
            <button className="secondary" onClick={download}>EXPORT ACTIVE DATA</button>
            <button className="secondary" onClick={() => loadData(JSON.stringify(demo))}>LOAD FICTIONAL DEMO</button>
          </div>
          <label htmlFor="dataset-editor" className="editor-label">DATASET JSON</label>
          <textarea id="dataset-editor" value={editor} onChange={e => setEditor(e.target.value)} spellCheck={false} rows={12} />
          <button className="secondary apply" onClick={() => loadData(editor)}>VALIDATE &amp; APPLY DATASET</button>
          <p className="data-meta">Source: {dataset.source} · Confidence: {dataset.confidence}<br />Coverage: {dataset.coverage}</p>
        </section>}

        {error && <div className="error" role="alert">{error}</div>}
        <button className="generate" onClick={generate}><span>GENERATE MY BUILD</span><span>↗</span></button>
        <div className="under-button"><span>BASED ON YOUR SELECTED DATASET</span><span>↓ &nbsp; RESULTS BELOW</span></div>

        {result && <section className="results" aria-live="polite">
          <div className="section-heading"><div><span className="step">03 / YOUR BUILD</span><h2>The game plan<span>.</span></h2><p>{profile.title} · Based on reset attributes</p></div><span className="caption">RECOMMENDATION READY</span></div>
          <div className="summary">
            <div><span>RECOMMENDED ARCHETYPE</span><strong>{result.archetype}</strong></div>
            <div><span>AP SPENT</span><strong>{result.spent} <small>/ {budget}</small></strong></div>
            <div><span>AP REMAINING</span><strong>{Number(budget) - result.spent}</strong></div>
          </div>
          <p className="result-note">Compared: {result.compared.join(", ")}. Coverage: {dataset.coverage} Optimal only for the selected dataset and this build's fixed scoring profile, not a guarantee of in-game performance.</p>
          {!result.starsIncluded && <p className="result-note">Skill Moves and Weak Foot are excluded from all comparisons because star costs are not available for every archetype.</p>}
          <div className="table-scroll"><table>
            <thead><tr><th>ATTRIBUTE</th><th>BASE</th><th>BUILD</th><th>UPGRADE</th><th>AP COST</th></tr></thead>
            <tbody>{Object.entries(GROUPS).flatMap(([group, names]) => [
              <tr className="group-row" key={group}><th colSpan={5}>{group.toUpperCase()}</th></tr>,
              ...names.map(name => { const row = result.rows.find(r => r.name === name)!; return <tr key={name}><td>{name}</td><td>{row.base}</td><td className="final-value">{row.final}</td><td>{row.final > row.base ? `+${row.final - row.base}` : "—"}</td><td>{row.cost}</td></tr>; }),
            ])}
              {result.starsIncluded && <tr className="group-row"><th colSpan={5}>OTHER</th></tr>}
              {result.rows.filter(r => r.star).map(row => <tr key={row.name}><td>{row.name}</td><td>{row.base} ★</td><td className="final-value">{row.final} ★</td><td>{row.final > row.base ? `+${row.final - row.base}` : "—"}</td><td>{row.cost}</td></tr>)}
            </tbody>
          </table></div>
          <p className="result-note">Height, weight, boosts and other game modifiers are not modeled. Individual game values may differ. Dataset source: {dataset.source}; confidence: {dataset.confidence}.</p>
        </section>}
      </div>
    </main>
    <footer><span>ARCHETYPER <b>©</b> PLAYER BUILD LAB</span><span>INDEPENDENT FAN PROJECT · NOT AFFILIATED WITH EA</span><span>{ATTRIBUTES.length} ATTRIBUTES / 3 BUILDS</span></footer>
  </div>;
}
