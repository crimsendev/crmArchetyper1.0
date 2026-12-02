import { useState } from "react";
import { ATTRIBUTES, demo, GROUPS, parseDataset, type Dataset } from "./data";
import { BUILDS, optimizeAll, type BuildId, type Result } from "./optimizer";


const STORAGE = "archetyper-dataset-v1";
const INPUTS = "archetyper-inputs-v1";
const icons: Record<BuildId, string> = { dribbler: "↗", midfield: "✦", defender: "⬡" };
const groupOrder = ["Pace", "Shooting", "Passing", "Dribbling", "Defending", "Physical"] as const;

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

function groupAverage(result: Result, group: keyof typeof GROUPS): number {
  const names: readonly string[] = GROUPS[group];
  const rows = result.rows.filter((row) => names.includes(row.name));
  return Math.round(rows.reduce((sum, row) => sum + row.final, 0) / rows.length);
}

export default function App() {
  const [initial] = useState(initialData);
  const [inputs] = useState(initialInputs);
  const [dataset, setDataset] = useState(initial.dataset);
  const [build, setBuild] = useState<BuildId>(inputs.build);
  const [budget, setBudget] = useState(inputs.budget);
  const [results, setResults] = useState<Result[]>(() => {
    if (!/^\d+$/.test(inputs.budget) || Number(inputs.budget) > 2000) return [];
    return optimizeAll(initial.dataset, inputs.build, Number(inputs.budget));
  });
  const [selected, setSelected] = useState(0);
  const [error, setError] = useState([initial.error, inputs.error].filter(Boolean).join(" "));
  const [editor, setEditor] = useState(JSON.stringify(initial.dataset, null, 2));
  const [dataOpen, setDataOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);

  function save(key: string, value: string) {
    try { localStorage.setItem(key, value); }
    catch { setError("Browser storage is unavailable. Your changes will not persist after closing this page."); }
  }
  function changeInputs(nextBuild: BuildId, nextBudget: string) {
    setBuild(nextBuild); setBudget(nextBudget); setResults([]); setSelected(0); setError("");
    save(INPUTS, JSON.stringify({ build: nextBuild, budget: nextBudget }));
  }
  function loadData(text: string) {
    try {
      const parsed = parseDataset(text);
      setDataset(parsed); setEditor(JSON.stringify(parsed, null, 2)); setResults([]); setSelected(0); setError("");
      save(STORAGE, JSON.stringify(parsed));
    } catch (e) { setError(e instanceof Error ? e.message : "Could not read dataset."); }
  }
  function generate() {
    try {
      if (!/^\d+$/.test(budget)) throw new Error("Enter a whole number of AP between 0 and 2000.");
      setResults(optimizeAll(dataset, build, Number(budget))); setSelected(0); setError("");
    } catch (e) { setResults([]); setError(e instanceof Error ? e.message : "Could not generate this build."); }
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

  const result = results[selected];
  const profile = build === "midfield"
    ? BUILDS.midfield
    : build === "defender"
      ? BUILDS.defender
      : BUILDS.dribbler;
  return <div className="app">
    <aside className="sidebar">
      <a className="brand" href="#top"><span className="brand-mark">A<span>.</span></span><span>ARCHETYPER<small>PLAYER BUILD LAB</small></span></a>
      <div className="nav-label">YOUR WORKSPACE</div>
      <nav aria-label="Main navigation">
        <a className="nav-link active" href="#generator"><span>◈</span> Build generator</a>
        <a className="nav-link" href="#alternatives"><span>☆</span> Alternative builds</a>
        <a className="nav-link" href="#details"><span>▤</span> Build details</a>
        <a className="nav-link" href="#dataset" onClick={() => setDataOpen(true)}><span>ⓘ</span> Manage dataset</a>
      </nav>
      <div className="sidebar-bottom"><span className="live-dot" /><div><strong>{dataset.name}</strong><small>Active dataset</small></div></div>
    </aside>

    <main id="top" className="main">
      <header className="page-header">
        <div><div className="eyebrow">PLAYER CAREER / BUILD LAB</div><h1>Archetype Generator</h1><p>Find an attribute allocation for your desired playstyle.</p></div>
        <div className="mode-pill"><span className="live-dot" /> Player Career <span> / </span> Build generator</div>
      </header>

      <div className="notice"><strong>Dataset notice:</strong> {dataset.confidence} · {dataset.coverage} <button onClick={() => setDataOpen(!dataOpen)} aria-expanded={dataOpen} aria-controls="dataset">{dataOpen ? "Close dataset" : "Manage dataset"} ↗</button></div>
      {error && <div className="error" role="alert">{error}</div>}

      <div className="dashboard">
        <section className="panel controls" id="generator">
          <div className="panel-heading"><div><span className="section-kicker">01 / BUILD SETUP</span><h2>Choose your build</h2></div><span className="heading-icon">✦</span></div>
          <p className="muted">Select a profile to shape your recommendation.</p>
          <div className="cards" role="group" aria-label="Build selection">
            {(Object.keys(BUILDS) as BuildId[]).map((id) => <button key={id} className={`build-card ${build === id ? "selected" : ""}`} onClick={() => changeInputs(id, budget)} aria-pressed={build === id}>
              <span className="card-icon">{icons[id]}</span><strong>{BUILDS[id].title}</strong>
            </button>)}
          </div>
          <div className="profile-description"><strong>{profile.subtitle}</strong><p>{profile.description}</p></div>
          <div className="control-divider" />
          <div className="panel-heading"><div><span className="section-kicker">02 / PARAMETERS</span><h2>Set your parameters</h2></div></div>
          <div className="parameter"><div><label htmlFor="budget">Attribute points</label><small>Available after resetting attributes</small></div><div className="input-wrap"><input id="budget" type="number" min="0" max="2000" step="1" value={budget} onChange={(e: React.ChangeEvent<HTMLInputElement>) => changeInputs(build, e.target.value)} /><span>AP</span></div></div>
          <p className="control-hint">Enter a whole number from 0 to 2,000. Recommendations use your selected profile and the active dataset.</p>
          <div className="dataset-card"><div className="dataset-icon">▦</div><div><span>ACTIVE DATASET</span><strong>{dataset.name}</strong><small>{dataset.game} · {dataset.mode}</small></div></div>
          <button className="generate" onClick={generate}><span>✦ &nbsp; Generate best build</span><span>→</span></button>
          <p className="under-button">Optimized for your selected data and profile</p>
        </section>

        <section className="panel optimal" aria-live="polite">
          <div className="panel-heading"><div><span className="section-kicker">03 / YOUR RECOMMENDATION</span><h2><span className="trophy">✦</span> {selected === 0 ? "Optimal build" : "Alternative build"}</h2></div>{result && <span className="status-pill">{selected === 0 ? "BEST MATCH" : `RANK ${selected + 1}`}</span>}</div>
          {result ? <>
            <div className="result-title"><span className="result-icon">{icons[build]}</span><div><h3>{result.archetype}</h3><p>{profile.title} profile · {profile.subtitle}</p></div></div>
            <div className="summary"><div><span>AP SPENT</span><strong>{result.spent}<small> / {budget}</small></strong></div><div><span>AP REMAINING</span><strong>{Number(budget) - result.spent}</strong></div><div><span>ARCHETYPES</span><strong>{results.length}</strong></div></div>
            <div className="ratings-heading"><h3>Attribute overview</h3><span>GROUP AVERAGES</span></div>
            <div className="ratings">{groupOrder.map((group) => { const average = groupAverage(result, group); return <div className="rating" key={group}><span>{group}</span><div className="bar"><span style={{ width: `${average}%` }} /></div><strong>{average}</strong></div>; })}</div>
            <div className="build-summary"><h3>Build summary</h3><p><span>✓</span> Optimized for the {profile.title.toLowerCase()} scoring profile</p><p><span>✓</span> {result.spent} AP allocated across available upgrades</p><p><span>✓</span> Compared {result.compared.length} dataset {result.compared.length === 1 ? "archetype" : "archetypes"}</p></div>
            <p className="result-note">Group values are simple averages, not in-game ratings. Optimal only for the selected dataset and fixed scoring profile, not a guarantee of gameplay performance.</p>
          </> : <div className="empty-state"><span>✧</span><h3>Ready when you are</h3><p>Generate a build to see your recommendation and attribute breakdown.</p></div>}
        </section>

        <aside className="details-column" id="details">
          <div className="player-card">
            <div className="player-card-top"><span>PLAYER BUILD</span><span>✦</span></div>
            <div className="player-symbol">◈</div>
            <div className="player-card-bottom"><span>{result ? (selected === 0 ? "OPTIMAL ARCHETYPE" : "ALTERNATIVE ARCHETYPE") : "YOUR ARCHETYPE"}</span><strong>{result?.archetype ?? "Build your player"}</strong><small>{profile.title} / PLAYER CAREER</small></div>
          </div>
          <div className="panel detail-panel"><div className="panel-heading"><h2>Detailed attributes</h2><span className="section-kicker">{result ? `${ATTRIBUTES.length} STATS` : "—"}</span></div>
            {result ? <><div className="detail-list">{result.rows.filter((row) => !row.star).slice(0, 10).map((row) => <div key={row.name}><span>{row.name}</span><strong>{row.final}</strong></div>)}</div><button className="secondary detail-toggle" onClick={() => setDetailsOpen(!detailsOpen)} aria-expanded={detailsOpen} aria-controls="full-stats">{detailsOpen ? "Hide full stats ↑" : "View full stats ↓"}</button></> : <p className="muted">Your attributes will appear here after generation.</p>}
          </div>
        </aside>
      </div>

      <section className="panel alternatives" id="alternatives"><div className="panel-heading"><div><span className="section-kicker">EXPLORE YOUR OPTIONS</span><h2>Alternative builds</h2></div><span className="muted">{results.length ? `${results.length} compared` : "Generate to compare"}</span></div>
        {results.length > 1 ? <div className="alternative-grid">{results.map((item, index: number) => <button key={item.archetype} className={`alternative ${selected === index ? "is-selected" : ""}`} onClick={() => setSelected(index)} aria-pressed={selected === index}><span className="alt-icon">{index === 0 ? "✦" : "◇"}</span><span><strong>{item.archetype}</strong><small>{index === 0 ? "Best match" : `Rank ${index + 1}`} · {item.spent} AP</small></span><span className="alt-arrow">›</span></button>)}</div> : <p className="muted">{results.length === 1 ? "The active dataset contains only one archetype." : "Your alternatives will appear here when you generate a build."}</p>}
      </section>

      {result && detailsOpen && <section className="panel full-stats" id="full-stats"><div className="panel-heading"><div><span className="section-kicker">COMPLETE BREAKDOWN</span><h2>{result.archetype} attributes</h2></div></div>
        <div className="table-scroll"><table><thead><tr><th>ATTRIBUTE</th><th>BASE</th><th>BUILD</th><th>UPGRADE</th><th>AP COST</th></tr></thead><tbody>
          {Object.entries(GROUPS).flatMap(([group, names]) => [
            <tr className="group-row" key={group}><th colSpan={5}>{group.toUpperCase()}</th></tr>,
            ...names.map((name) => { const row = result.rows.find((r) => r.name === name)!; return <tr key={name}><td>{name}</td><td>{row.base}</td><td className="final-value">{row.final}</td><td>{row.final > row.base ? `+${row.final - row.base}` : "—"}</td><td>{row.cost}</td></tr>; }),
          ])}
          {result.starsIncluded && <tr className="group-row"><th colSpan={5}>OTHER</th></tr>}
          {result.rows.filter((r) => r.star).map((row) => <tr key={row.name}><td>{row.name}</td><td>{row.base} ★</td><td className="final-value">{row.final} ★</td><td>{row.final > row.base ? `+${row.final - row.base}` : "—"}</td><td>{row.cost}</td></tr>)}
        </tbody></table></div>
        {!result.starsIncluded && <p className="result-note">Skill Moves and Weak Foot are excluded from all comparisons because star costs are not available for every archetype.</p>}
        <p className="result-note">Height, weight, boosts and other game modifiers are not modeled. Dataset source: {dataset.source}; confidence: {dataset.confidence}.</p>
      </section>}

      <section className={`panel data-panel ${dataOpen ? "" : "data-panel-closed"}`} id="dataset" hidden={!dataOpen}>
        <span className="section-kicker">DATA / SOURCE</span><h2>Bring your own data</h2>
        <p>Use a complete, verified Player Career dataset. The example is fictional. Edit the JSON or import a file; each attribute needs a baseline, cap and one AP cost per upgrade step. See DATA_GUIDE.md for the format.</p>
        <div className="data-actions"><label className="secondary file-label">Import JSON<input type="file" accept=".json,application/json" onChange={(e: React.ChangeEvent<HTMLInputElement>) => { void importFile(e.target.files?.[0]); e.target.value = ""; }} /></label><button className="secondary" onClick={download}>Export active data</button><button className="secondary" onClick={() => loadData(JSON.stringify(demo))}>Load fictional demo</button></div>
        <label htmlFor="dataset-editor" className="editor-label">DATASET JSON</label><textarea id="dataset-editor" value={editor} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setEditor(e.target.value)} spellCheck={false} rows={12} />
        <button className="secondary apply" onClick={() => loadData(editor)}>Validate &amp; apply dataset</button>
        <p className="data-meta">Source: {dataset.source} · Confidence: {dataset.confidence}<br />Coverage: {dataset.coverage}</p>
      </section>
      <footer><span>ARCHETYPER / PLAYER BUILD LAB</span><span>INDEPENDENT FAN PROJECT · NOT AFFILIATED WITH EA</span></footer>
    </main>
  </div>;
}
