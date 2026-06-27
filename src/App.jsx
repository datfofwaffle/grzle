import { useState, useEffect, useRef } from "react";

// ─── Constants ────────────────────────────────────────────────────────────────

const LIFTS = ["Squat", "Bench Press", "Deadlift", "Overhead Press"];

const PROGRAMS = {
  "5/3/1": {
    description: "Jim Wendler's 4-week wave loading cycle. Each week you work up to a challenging top set for max reps (+).",
    weeks: [
      { label: "Week 1 — 5s", sets: [{ pct: 0.65, reps: 5 }, { pct: 0.75, reps: 5 }, { pct: 0.85, reps: "5+" }] },
      { label: "Week 2 — 3s", sets: [{ pct: 0.70, reps: 3 }, { pct: 0.80, reps: 3 }, { pct: 0.90, reps: "3+" }] },
      { label: "Week 3 — 5/3/1", sets: [{ pct: 0.75, reps: 5 }, { pct: 0.85, reps: 3 }, { pct: 0.95, reps: "1+" }] },
      { label: "Week 4 — Deload", sets: [{ pct: 0.40, reps: 5 }, { pct: 0.50, reps: 5 }, { pct: 0.60, reps: 5 }] },
    ],
  },
  "Percentage Pyramid": {
    description: "Classic high school pyramid: ramp up through 5 sets, hitting your heaviest in the middle, then descend.",
    weeks: [
      { label: "Week 1 — Base", sets: [{ pct: 0.50, reps: 10 }, { pct: 0.65, reps: 8 }, { pct: 0.75, reps: 6 }, { pct: 0.65, reps: 8 }, { pct: 0.50, reps: 10 }] },
      { label: "Week 2 — Build", sets: [{ pct: 0.55, reps: 8 }, { pct: 0.70, reps: 6 }, { pct: 0.80, reps: 4 }, { pct: 0.70, reps: 6 }, { pct: 0.55, reps: 8 }] },
      { label: "Week 3 — Peak", sets: [{ pct: 0.60, reps: 6 }, { pct: 0.75, reps: 4 }, { pct: 0.85, reps: "2+" }, { pct: 0.75, reps: 4 }, { pct: 0.60, reps: 6 }] },
      { label: "Week 4 — Deload", sets: [{ pct: 0.50, reps: 8 }, { pct: 0.60, reps: 6 }, { pct: 0.65, reps: 5 }] },
    ],
  },
  "Linear %": {
    description: "Simple 3-day linear progression using fixed percentages. Add weight to your 1RM every 4 weeks.",
    weeks: [
      { label: "Week 1", sets: [{ pct: 0.60, reps: 5 }, { pct: 0.70, reps: 5 }, { pct: 0.75, reps: 5 }] },
      { label: "Week 2", sets: [{ pct: 0.65, reps: 5 }, { pct: 0.75, reps: 5 }, { pct: 0.80, reps: 5 }] },
      { label: "Week 3", sets: [{ pct: 0.70, reps: 3 }, { pct: 0.80, reps: 3 }, { pct: 0.85, reps: 3 }] },
      { label: "Week 4 — Deload", sets: [{ pct: 0.50, reps: 5 }, { pct: 0.60, reps: 5 }, { pct: 0.65, reps: 5 }] },
    ],
  },
};

const STORAGE_KEY = "kris_strength_v5";

const TRAINING_DAYS = [
  { id: 1, label: "Day 1", muscles: "Chest & Triceps" },
  { id: 2, label: "Day 2", muscles: "Shoulders & Biceps" },
  { id: 3, label: "Day 3", muscles: "Rest", isRest: true },
  { id: 4, label: "Day 4", muscles: "Back & Abs" },
  { id: 5, label: "Day 5", muscles: "Legs" },
];

function load() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; } catch { return {}; }
}
function save(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function round5(n) { return Math.round(n / 5) * 5; }
function calcWeight(oneRM, pct) { return round5(oneRM * pct); }

// ─── Shared LiftCard (used for both built-in and custom exercises) ─────────────

const DIFFICULTY = [
  { key: "easy", label: "Easy", color: "var(--green)" },
  { key: "hard", label: "Hard", color: "#facc15" },
  { key: "max",  label: "Max",  color: "var(--accent2)" },
];

function SetRow({ set, oneRM, loggedReps, loggedDifficulty, onLog, onLogDifficulty }) {
  const weight = oneRM ? calcWeight(oneRM, set.pct) : "—";
  const isAmrap = typeof set.reps === "string";
  const hasReps = loggedReps !== null && loggedReps !== undefined;
  return (
    <div className="set-row-wrap">
      <div className="set-row">
        <span className="set-pct">{Math.round(set.pct * 100)}%</span>
        <span className="set-weight">{weight}<span className="unit"> lb</span></span>
        <span className="set-reps-target">{set.reps} reps</span>
        <div className="set-log">
          <input
            type="number" min="0"
            placeholder={isAmrap ? "AMRAP" : set.reps}
            value={loggedReps ?? ""}
            onChange={e => onLog(e.target.value === "" ? null : Number(e.target.value))}
            className="rep-input"
          />
        </div>
      </div>
      {hasReps && (
        <div className="difficulty-row">
          <span className="difficulty-label">Felt:</span>
          {DIFFICULTY.map(d => (
            <button
              key={d.key}
              className={"diff-btn" + (loggedDifficulty === d.key ? " selected" : "")}
              style={loggedDifficulty === d.key ? { background: d.color, color: "#000", borderColor: d.color } : {}}
              onClick={() => onLogDifficulty(d.key)}
            >
              {d.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function LiftCard({ lift, isCustom, program, weekIdx, oneRM, setOneRM, onDelete, history, onLogSet, onLogDifficulty }) {
  const week = PROGRAMS[program].weeks[weekIdx];
  const [editingRM, setEditingRM] = useState(false);
  const [rmDraft, setRmDraft] = useState(oneRM ?? "");

  const completedToday = history.filter(h => {
    const d = new Date(h.date);
    const today = new Date();
    return d.toDateString() === today.toDateString() && h.lift === lift && h.week === weekIdx;
  });

  return (
    <div className="lift-card">
      <div className="lift-header">
        <h3 style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {isCustom && <span className="custom-tag">Custom</span>}
          {lift}
        </h3>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div className="rm-badge" onClick={() => setEditingRM(true)} title="Click to edit 1RM">
            {editingRM ? (
              <form onSubmit={e => { e.preventDefault(); setOneRM(Number(rmDraft)); setEditingRM(false); }} className="rm-form">
                <input autoFocus type="number" value={rmDraft} onChange={e => setRmDraft(e.target.value)} className="rm-input" />
                <button type="submit" className="rm-save">✓</button>
              </form>
            ) : (
              <span>{oneRM ? `${oneRM} lb 1RM` : "Set 1RM"} <span className="edit-hint">✎</span></span>
            )}
          </div>
          {isCustom && onDelete && (
            <button className="delete-ex-btn" onClick={onDelete} title="Remove exercise">✕</button>
          )}
        </div>
      </div>
      <div className="sets-list">
        <div className="sets-header">
          <span>%</span><span>Weight</span><span>Target</span><span>Logged</span>
        </div>
        {week.sets.map((set, i) => {
          const logged = completedToday.find(h => h.setIdx === i);
          return (
            <SetRow
              key={i}
              set={set}
              oneRM={oneRM}
              loggedReps={logged?.reps ?? null}
              loggedDifficulty={logged?.difficulty ?? null}
              onLog={reps => onLogSet(lift, weekIdx, i, set, reps)}
              onLogDifficulty={diff => onLogDifficulty(lift, weekIdx, i, diff)}
            />
          );
        })}
      </div>
    </div>
  );
}

// ─── Add Exercise Modal ───────────────────────────────────────────────────────

function AddExerciseForm({ onAdd, onCancel }) {
  const [name, setName] = useState("");
  const [rm, setRm] = useState("");

  function handleSubmit() {
    const trimmed = name.trim();
    if (!trimmed) return;
    onAdd(trimmed, rm ? Number(rm) : null);
  }

  return (
    <div className="add-ex-form">
      <p className="add-ex-label">Exercise Name</p>
      <input
        autoFocus
        type="text"
        placeholder="e.g. Romanian Deadlift, Incline Bench…"
        value={name}
        onChange={e => setName(e.target.value)}
        onKeyDown={e => { if (e.key === "Escape") onCancel(); }}
        className="add-ex-input"
      />
      <p className="add-ex-label" style={{ marginTop: 14 }}>
        Starting 1RM <span className="add-ex-optional">(optional — you can set it later in Setup)</span>
      </p>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <input
          type="number" min="0" placeholder="0"
          value={rm}
          onChange={e => setRm(e.target.value)}
          className="add-ex-input rm-ex-input"
        />
        <span className="add-ex-unit">lb</span>
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
        <button className="timer-btn secondary" style={{ flex: 1, padding: "11px" }} onClick={onCancel}>Cancel</button>
        <button className="timer-btn primary" style={{ flex: 2, padding: "11px" }} onClick={handleSubmit} disabled={!name.trim()}>
          Add Exercise
        </button>
      </div>
    </div>
  );
}

// ─── Timer Component ──────────────────────────────────────────────────────────

const REST_PRESETS = [
  { label: "60s", seconds: 60 },
  { label: "90s", seconds: 90 },
  { label: "2 min", seconds: 120 },
  { label: "3 min", seconds: 180 },
];

function TimerView() {
  const [mode, setMode] = useState("stopwatch");
  const [swRunning, setSwRunning] = useState(false);
  const [swTime, setSwTime] = useState(0);
  const swRef = useRef(null);
  const swStartRef = useRef(null);
  const [cdTarget, setCdTarget] = useState(90);
  const [cdTime, setCdTime] = useState(90);
  const [cdRunning, setCdRunning] = useState(false);
  const [cdDone, setCdDone] = useState(false);
  const cdRef = useRef(null);
  const [cdMin, setCdMin] = useState("1");
  const [cdSec, setCdSec] = useState("30");

  useEffect(() => {
    if (swRunning) {
      swStartRef.current = Date.now() - swTime;
      swRef.current = setInterval(() => { setSwTime(Date.now() - swStartRef.current); }, 50);
    } else { clearInterval(swRef.current); }
    return () => clearInterval(swRef.current);
  }, [swRunning]);

  useEffect(() => {
    if (cdRunning) {
      cdRef.current = setInterval(() => {
        setCdTime(prev => {
          if (prev <= 1) { clearInterval(cdRef.current); setCdRunning(false); setCdDone(true); return 0; }
          return prev - 1;
        });
      }, 1000);
    } else { clearInterval(cdRef.current); }
    return () => clearInterval(cdRef.current);
  }, [cdRunning]);

  function fmtSw(ms) {
    const totalSec = Math.floor(ms / 1000);
    return { min: Math.floor(totalSec / 60).toString().padStart(2, "0"), sec: (totalSec % 60).toString().padStart(2, "0"), cent: Math.floor((ms % 1000) / 10).toString().padStart(2, "0") };
  }
  function fmtCd(s) {
    return { min: Math.floor(s / 60).toString().padStart(2, "0"), sec: (s % 60).toString().padStart(2, "0") };
  }
  function applyPreset(seconds) {
    setCdRunning(false); setCdDone(false); setCdTarget(seconds); setCdTime(seconds);
    setCdMin(String(Math.floor(seconds / 60))); setCdSec(String(seconds % 60).padStart(2, "0"));
  }
  function applyCustom() {
    const total = (parseInt(cdMin) || 0) * 60 + (parseInt(cdSec) || 0);
    if (total > 0) { setCdRunning(false); setCdDone(false); setCdTarget(total); setCdTime(total); }
  }
  function cdStartPause() {
    if (cdDone) { setCdTime(cdTarget); setCdDone(false); setCdRunning(true); }
    else { setCdRunning(r => !r); }
  }

  const sw = fmtSw(swTime);
  const cd = fmtCd(cdTime);
  const cdPct = cdTarget > 0 ? (cdTime / cdTarget) * 100 : 100;
  const circumference = 2 * Math.PI * 90;

  return (
    <div className="timer-view">
      <div className="timer-mode-toggle">
        <button className={`mode-btn${mode === "stopwatch" ? " active" : ""}`} onClick={() => setMode("stopwatch")}>Stopwatch</button>
        <button className={`mode-btn${mode === "countdown" ? " active" : ""}`} onClick={() => setMode("countdown")}>Countdown</button>
      </div>
      {mode === "stopwatch" && (
        <div className="sw-wrapper">
          <div className="sw-display">
            <span className="sw-time">{sw.min}<span className="sw-colon">:</span>{sw.sec}</span>
            <span className="sw-cent">.{sw.cent}</span>
          </div>
          <div className="timer-controls">
            <button className="timer-btn secondary" onClick={() => { setSwRunning(false); setSwTime(0); }}>Reset</button>
            <button className={`timer-btn primary${swRunning ? " running" : ""}`} onClick={() => setSwRunning(r => !r)}>
              {swRunning ? "Pause" : swTime > 0 ? "Resume" : "Start"}
            </button>
          </div>
        </div>
      )}
      {mode === "countdown" && (
        <div className="cd-wrapper">
          <div className="cd-ring-container">
            <svg className="cd-ring" viewBox="0 0 200 200">
              <circle cx="100" cy="100" r="90" fill="none" stroke="var(--border)" strokeWidth="8" />
              <circle cx="100" cy="100" r="90" fill="none"
                stroke={cdDone ? "var(--accent2)" : "var(--accent)"} strokeWidth="8" strokeLinecap="round"
                strokeDasharray={circumference} strokeDashoffset={circumference * (1 - cdPct / 100)}
                transform="rotate(-90 100 100)" style={{ transition: cdRunning ? "stroke-dashoffset 1s linear" : "none" }} />
            </svg>
            <div className="cd-display">
              {cdDone ? <div className="cd-done-text">REST<br />DONE</div>
                : <span className="cd-time">{cd.min}<span className="cd-colon">:</span>{cd.sec}</span>}
            </div>
          </div>
          <div className="cd-presets">
            {REST_PRESETS.map(p => (
              <button key={p.label} className={`preset-btn${cdTarget === p.seconds && !cdRunning && !cdDone ? " active" : ""}`} onClick={() => applyPreset(p.seconds)}>{p.label}</button>
            ))}
          </div>
          <div className="cd-custom">
            <input type="number" min="0" max="59" value={cdMin} onChange={e => setCdMin(e.target.value)} className="cd-input" placeholder="mm" />
            <span className="cd-sep">:</span>
            <input type="number" min="0" max="59" value={cdSec} onChange={e => setCdSec(e.target.value)} className="cd-input" placeholder="ss" />
            <button className="cd-set-btn" onClick={applyCustom}>Set</button>
          </div>
          <div className="timer-controls">
            <button className="timer-btn secondary" onClick={() => { setCdRunning(false); setCdDone(false); setCdTime(cdTarget); }}>Reset</button>
            <button className={`timer-btn primary${cdRunning ? " running" : ""}`} onClick={cdStartPause}>
              {cdDone ? "Again" : cdRunning ? "Pause" : cdTime < cdTarget ? "Resume" : "Start"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}


// ─── Progress / Stats ─────────────────────────────────────────────────────────

function Sparkline({ points, color = "var(--accent)", width = 220, height = 56 }) {
  if (!points || points.length < 2) return (
    <div style={{height:height,display:"flex",alignItems:"center",justifyContent:"center"}}>
      <span style={{fontSize:"0.75rem",color:"var(--muted)"}}>Not enough data yet</span>
    </div>
  );
  const vals = points.map(p => p.y);
  const minV = Math.min(...vals);
  const maxV = Math.max(...vals);
  const range = maxV - minV || 1;
  const pad = 6;
  const w = width - pad * 2;
  const h = height - pad * 2;
  const toX = (i) => pad + (i / (points.length - 1)) * w;
  const toY = (v) => pad + h - ((v - minV) / range) * h;
  const pathD = points.map((p, i) => `${i === 0 ? "M" : "L"} ${toX(i)} ${toY(p.y)}`).join(" ");
  const areaD = `${pathD} L ${toX(points.length-1)} ${height} L ${toX(0)} ${height} Z`;
  const lastX = toX(points.length - 1);
  const lastY = toY(points[points.length - 1].y);
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{overflow:"visible"}}>
      <defs>
        <linearGradient id={"grad-" + color.replace(/[^a-z0-9]/gi,"")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.18"/>
          <stop offset="100%" stopColor={color} stopOpacity="0"/>
        </linearGradient>
      </defs>
      <path d={areaD} fill={`url(#grad-${color.replace(/[^a-z0-9]/gi,"")})`}/>
      <path d={pathD} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"/>
      <circle cx={lastX} cy={lastY} r="3.5" fill={color}/>
    </svg>
  );
}

function ProgressView({ history, oneRMs, allLifts }) {
  const [selectedLift, setSelectedLift] = useState(allLifts[0] || "");
  const [chartMode, setChartMode] = useState("est1rm"); // est1rm | reps | volume

  // Compute PRs per lift
  function getPR(lift) {
    const sets = history.filter(h => h.lift === lift && h.reps && h.weight);
    if (!sets.length) return null;
    // Best estimated 1RM from any logged set
    const best = sets.reduce((best, s) => {
      const est = s.weight * (1 + s.reps / 30);
      return est > best ? est : best;
    }, 0);
    return Math.round(best);
  }

  // Build chart data for selected lift
  function getChartData(lift) {
    const byDate = {};
    history.filter(h => h.lift === lift && h.reps != null).forEach(h => {
      const d = new Date(h.date).toDateString();
      if (!byDate[d]) byDate[d] = [];
      byDate[d].push(h);
    });
    const dates = Object.keys(byDate).sort((a,b) => new Date(a) - new Date(b));
    return dates.map((d, i) => {
      const sets = byDate[d];
      const topSet = sets.reduce((best, s) => {
        const val = chartMode === "est1rm"
          ? (s.weight ? s.weight * (1 + (s.reps||0) / 30) : 0)
          : chartMode === "reps" ? (s.reps || 0)
          : (s.weight ? s.weight * (s.reps||0) : 0);
        return val > best.val ? { val, s } : best;
      }, { val: 0, s: null });
      return { x: i, y: Math.round(topSet.val), date: d, raw: topSet.s };
    });
  }

  const chartData = selectedLift ? getChartData(selectedLift) : [];
  const chartColors = { est1rm: "var(--accent)", reps: "var(--green)", volume: "#818cf8" };

  // Latest estimated 1RM for selected lift
  const latestEst = chartData.length ? chartData[chartData.length-1].y : null;
  const firstEst  = chartData.length > 1 ? chartData[0].y : null;
  const delta = latestEst && firstEst ? latestEst - firstEst : null;

  return (
    <div className="progress-view">
      {/* PR Cards */}
      <div className="pr-section-label">Personal Records</div>
      <div className="pr-cards">
        {allLifts.map(lift => {
          const pr = getPR(lift);
          const current1rm = oneRMs[lift];
          return (
            <div key={lift} className="pr-card" onClick={() => setSelectedLift(lift)}>
              <div className="pr-lift-name">{lift}</div>
              <div className="pr-value">{pr ? `~${pr}` : "—"}<span className="pr-unit"> lb</span></div>
              <div className="pr-sub">Est. 1RM</div>
              {current1rm && <div className="pr-set-rm">Set 1RM: {current1rm} lb</div>}
            </div>
          );
        })}
      </div>

      {/* Chart section */}
      {allLifts.length > 0 && (
        <>
          <div className="chart-lift-selector">
            {allLifts.map(l => (
              <button key={l} className={"chart-lift-btn" + (selectedLift===l?" active":"")} onClick={() => setSelectedLift(l)}>
                {l}
              </button>
            ))}
          </div>

          <div className="chart-card">
            <div className="chart-mode-toggle">
              {[["est1rm","Est. 1RM"],["reps","Top Reps"],["volume","Volume"]].map(([m,label]) => (
                <button key={m} className={"chart-mode-btn"+(chartMode===m?" active":"")} onClick={()=>setChartMode(m)}>{label}</button>
              ))}
            </div>

            {chartData.length > 0 ? (
              <>
                <div className="chart-stat-row">
                  <div className="chart-stat">
                    <span className="chart-stat-val" style={{color: chartColors[chartMode]}}>
                      {latestEst}{chartMode === "volume" ? " lb" : chartMode === "est1rm" ? " lb" : " reps"}
                    </span>
                    <span className="chart-stat-label">Latest</span>
                  </div>
                  {delta !== null && (
                    <div className="chart-stat">
                      <span className="chart-stat-val" style={{color: delta >= 0 ? "var(--green)" : "var(--danger)"}}>
                        {delta >= 0 ? "+" : ""}{delta}{chartMode === "reps" ? " reps" : " lb"}
                      </span>
                      <span className="chart-stat-label">All-time change</span>
                    </div>
                  )}
                  <div className="chart-stat">
                    <span className="chart-stat-val">{chartData.length}</span>
                    <span className="chart-stat-label">Sessions</span>
                  </div>
                </div>
                <div style={{overflowX:"auto",paddingTop:4}}>
                  <Sparkline
                    points={chartData}
                    color={chartColors[chartMode]}
                    width={Math.max(220, chartData.length * 32)}
                    height={80}
                  />
                </div>
                {/* X-axis date labels */}
                <div className="chart-x-labels">
                  <span>{new Date(chartData[0].date).toLocaleDateString("en-US",{month:"short",day:"numeric"})}</span>
                  <span>{new Date(chartData[chartData.length-1].date).toLocaleDateString("en-US",{month:"short",day:"numeric"})}</span>
                </div>
              </>
            ) : (
              <div className="empty" style={{padding:"24px 0"}}>
                <strong>No data for {selectedLift} yet.</strong>
                Log some sets on Today to start tracking progress.
              </div>
            )}
          </div>
        </>
      )}

      {allLifts.length === 0 && (
        <div className="empty">
          <strong>No exercises set up yet.</strong>
          Head to Setup to add your lifts and 1RMs.
        </div>
      )}
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────

export default function StrengthApp() {
  const [view, setView] = useState("today");
  const [program, setProgram] = useState(() => load().program || "5/3/1");
  const [weekIdx, setWeekIdx] = useState(() => load().weekIdx ?? 0);
  const [oneRMs, setOneRMs] = useState(() => load().oneRMs || {});
  const [history, setHistory] = useState(() => load().history || []);
  const [customExercises, setCustomExercises] = useState(() => load().customExercises || []);
  const [showAddEx, setShowAddEx] = useState(false);
  const [activeDay, setActiveDay] = useState(() => load().activeDay ?? 1);
  // splitAssignments: { [liftName]: dayId }
  const [splitAssignments, setSplitAssignments] = useState(() => load().splitAssignments || {});

  const [toast, setToast] = useState(null);
  const [expandedSessions, setExpandedSessions] = useState({});

  useEffect(() => {
    save({ program, weekIdx, oneRMs, history, customExercises, activeDay, splitAssignments });
  }, [program, weekIdx, oneRMs, history, customExercises]);

  function showToast(msg) { setToast(msg); setTimeout(() => setToast(null), 2200); }
  function toggleSession(date) { setExpandedSessions(prev => ({ ...prev, [date]: !prev[date] })); }

  function handleSetOneRM(lift, val) {
    setOneRMs(prev => ({ ...prev, [lift]: val }));
    showToast(`${lift} 1RM set to ${val} lb`);
  }

  function handleLogSet(lift, week, setIdx, set, reps) {
    const entry = {
      id: Date.now(), date: new Date().toISOString(),
      lift, week, setIdx, pct: set.pct, targetReps: set.reps, reps,
      weight: oneRMs[lift] ? calcWeight(oneRMs[lift], set.pct) : null,
      difficulty: null,
    };
    setHistory(prev => {
      const existing = prev.find(h => h.lift === lift && h.week === week && h.setIdx === setIdx && new Date(h.date).toDateString() === new Date().toDateString());
      const filtered = prev.filter(h => !(h.lift === lift && h.week === week && h.setIdx === setIdx && new Date(h.date).toDateString() === new Date().toDateString()));
      // preserve difficulty if re-logging reps
      if (existing?.difficulty) entry.difficulty = existing.difficulty;
      return [...filtered, entry];
    });
    if (reps !== null) showToast(`Logged: ${lift} ${reps} reps @ ${entry.weight ?? "?"}lb`);
  }

  function handleLogDifficulty(lift, week, setIdx, difficulty) {
    setHistory(prev => prev.map(h => {
      if (h.lift === lift && h.week === week && h.setIdx === setIdx && new Date(h.date).toDateString() === new Date().toDateString()) {
        return { ...h, difficulty };
      }
      return h;
    }));
    const label = DIFFICULTY.find(d => d.key === difficulty)?.label ?? difficulty;
    showToast(`${lift} set — ${label}`);
  }

  function handleAssignDay(lift, dayId) {
    setSplitAssignments(prev => ({ ...prev, [lift]: dayId === 0 ? null : dayId }));
  }

  function advanceWeek() {
    const maxWeeks = PROGRAMS[program].weeks.length;
    const next = (weekIdx + 1) % maxWeeks;
    setWeekIdx(next);
    if (next === 0) showToast("Cycle complete! Consider adding 5–10 lb to your 1RMs.");
    else showToast(`Advanced to ${PROGRAMS[program].weeks[next].label}`);
  }

  function handleAddExercise(name, rm) {
    const ex = { id: Date.now(), name };
    setCustomExercises(prev => [...prev, ex]);
    if (rm) setOneRMs(prev => ({ ...prev, [name]: rm }));
    showToast(`${name} added!`);
  }

  function handleDeleteExercise(name, id) {
    setCustomExercises(prev => prev.filter(e => e.id !== id));
    setOneRMs(prev => { const n = { ...prev }; delete n[name]; return n; });
    setHistory(prev => prev.filter(h => h.lift !== name));
    showToast("Exercise removed");
  }

  const currentWeek = PROGRAMS[program].weeks[weekIdx];
  const allLiftsHaveRM = LIFTS.every(l => oneRMs[l]);

  // Group history: date → { byExercise: { liftName: [sets] } }
  const histByDate = history.reduce((acc, h) => {
    const d = new Date(h.date).toDateString();
    if (!acc[d]) acc[d] = { byExercise: {} };
    if (!acc[d].byExercise[h.lift]) acc[d].byExercise[h.lift] = [];
    acc[d].byExercise[h.lift].push(h);
    return acc;
  }, {});
  const histDates = Object.keys(histByDate).sort((a, b) => new Date(b) - new Date(a));

  // All lifts (built-in + custom) for Setup
  const allLifts = [...LIFTS, ...customExercises.map(e => e.name)];

  // Lifts assigned to active training day
  const activeTrainingDay = TRAINING_DAYS.find(d => d.id === activeDay);
  const liftsForActiveDay = activeTrainingDay?.isRest ? [] : allLifts.filter(l => splitAssignments[l] === activeDay);
  const unassignedLifts = allLifts.filter(l => !splitAssignments[l]);

  return (
    <div className="app">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@400;600;700;900&family=Barlow:wght@400;500;600&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        :root {
          --bg: #0e0e0e; --surface: #161616; --surface2: #1e1e1e;
          --border: #2a2a2a; --accent: #f0ba3e; --accent2: #ff6b35;
          --text: #f0f0f0; --muted: #888; --danger: #ff4444; --green: #4ade80; --radius: 10px;
        }
        body { background: var(--bg); color: var(--text); font-family: 'Barlow', sans-serif; }
        .app { min-height: 100vh; max-width: 480px; margin: 0 auto; display: flex; flex-direction: column; background: var(--bg); }

        /* Header */
        .app-header { padding: 20px 20px 0; display: flex; justify-content: space-between; align-items: flex-end; }
        .app-header-logo { display: flex; align-items: center; }
        
        .week-badge { background: var(--surface2); border: 1px solid var(--border); border-radius: 20px; padding: 4px 12px; font-family: 'Barlow Condensed', sans-serif; font-size: 0.85rem; font-weight: 600; letter-spacing: 0.5px; color: var(--accent); text-transform: uppercase; cursor: pointer; transition: background 0.15s; }
        .week-badge:hover { background: var(--border); }

        /* Nav */
        .nav { display: flex; gap: 4px; padding: 16px 20px 0; }
        .nav-btn { flex: 1; padding: 8px 4px; background: none; border: none; border-bottom: 2px solid transparent; color: var(--muted); font-family: 'Barlow Condensed', sans-serif; font-size: 0.9rem; font-weight: 700; letter-spacing: 0.5px; text-transform: uppercase; cursor: pointer; transition: all 0.15s; }
        .nav-btn.active { color: var(--accent); border-bottom-color: var(--accent); }

        /* Content */
        .content { flex: 1; padding: 16px 20px 100px; overflow-y: auto; }

        /* Lift cards */
        .lift-card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); margin-bottom: 14px; overflow: hidden; }
        .lift-header { display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; border-bottom: 1px solid var(--border); background: var(--surface2); }
        .lift-header h3 { font-family: 'Barlow Condensed', sans-serif; font-size: 1.25rem; font-weight: 900; letter-spacing: 0.5px; text-transform: uppercase; }
        .custom-tag { font-family: 'Barlow Condensed', sans-serif; font-size: 0.65rem; font-weight: 700; background: var(--accent2); color: #fff; border-radius: 4px; padding: 2px 6px; letter-spacing: 0.5px; text-transform: uppercase; }
        .rm-badge { background: var(--bg); border: 1px solid var(--accent); border-radius: 20px; padding: 3px 12px; font-size: 0.8rem; font-weight: 600; color: var(--accent); cursor: pointer; transition: background 0.15s; }
        .rm-badge:hover { background: #1a1f00; }
        .edit-hint { opacity: 0.6; font-size: 0.75rem; }
        .rm-form { display: flex; gap: 4px; align-items: center; }
        .rm-input { width: 70px; background: var(--surface); border: 1px solid var(--accent); border-radius: 6px; color: var(--accent); font-size: 0.85rem; padding: 2px 6px; outline: none; }
        .rm-save { background: var(--accent); color: #000; border: none; border-radius: 4px; padding: 2px 6px; font-weight: 700; cursor: pointer; }
        .delete-ex-btn { background: none; border: none; color: var(--muted); font-size: 0.95rem; cursor: pointer; padding: 2px 6px; border-radius: 4px; transition: color 0.15s; line-height: 1; }
        .delete-ex-btn:hover { color: var(--danger); }

        /* Sets */
        .sets-header { display: grid; grid-template-columns: 50px 1fr 80px 80px; padding: 6px 16px; font-size: 0.7rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; color: var(--muted); border-bottom: 1px solid var(--border); }
        .sets-list { padding: 4px 0; }
        .set-row-old-removed { display: none; }
        
        .set-pct { font-family: 'Barlow Condensed', sans-serif; font-size: 0.95rem; font-weight: 700; color: var(--muted); }
        .set-weight { font-family: 'Barlow Condensed', sans-serif; font-size: 1.4rem; font-weight: 900; color: var(--text); }
        .set-weight .unit { font-size: 0.7rem; color: var(--muted); font-weight: 400; }
        .set-reps-target { font-size: 0.85rem; color: var(--muted); font-weight: 500; }
        .set-log { display: flex; }
        .rep-input { width: 60px; background: var(--surface2); border: 1px solid var(--border); border-radius: 6px; color: var(--text); font-size: 0.9rem; font-weight: 600; padding: 4px 8px; outline: none; transition: border-color 0.15s; text-align: center; }
        .rep-input:focus { border-color: var(--accent); }
        .rep-input::placeholder { color: #444; }

        /* Section divider */
        .section-divider { font-family: 'Barlow Condensed', sans-serif; font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: var(--muted); margin: 22px 0 10px; padding-bottom: 6px; border-bottom: 1px solid var(--border); }

        /* Add exercise */
        .add-ex-btn { width: 100%; margin-top: 10px; padding: 13px; background: none; border: 1px dashed var(--border); border-radius: var(--radius); color: var(--muted); font-family: 'Barlow Condensed', sans-serif; font-size: 1rem; font-weight: 700; letter-spacing: 0.5px; cursor: pointer; transition: all 0.15s; }
        .add-ex-btn:hover { border-color: var(--accent); color: var(--accent); }
        .add-ex-form { background: var(--surface); border: 1px solid var(--accent); border-radius: var(--radius); padding: 16px; margin-top: 10px; }
        .add-ex-label { font-family: 'Barlow Condensed', sans-serif; font-size: 0.8rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; color: var(--muted); margin-bottom: 6px; }
        .add-ex-optional { font-size: 0.75rem; font-weight: 400; text-transform: none; letter-spacing: 0; color: var(--muted); }
        .add-ex-input { width: 100%; background: var(--surface2); border: 1px solid var(--border); border-radius: 8px; color: var(--text); font-size: 1rem; font-weight: 500; padding: 10px 12px; outline: none; transition: border-color 0.15s; }
        .add-ex-input:focus { border-color: var(--accent); }
        .add-ex-input::placeholder { color: #444; }
        .rm-ex-input { width: 100px !important; text-align: center; font-weight: 700; }
        .add-ex-unit { color: var(--muted); font-size: 0.9rem; }

        /* Program view */
        .program-selector { display: flex; gap: 8px; margin-bottom: 16px; flex-wrap: wrap; }
        .prog-btn { padding: 8px 14px; background: var(--surface); border: 1px solid var(--border); border-radius: 8px; color: var(--muted); font-family: 'Barlow Condensed', sans-serif; font-size: 0.9rem; font-weight: 700; letter-spacing: 0.5px; cursor: pointer; transition: all 0.15s; }
        .prog-btn.active { background: var(--accent); color: #000; border-color: var(--accent); }
        .prog-desc { font-size: 0.85rem; color: var(--muted); line-height: 1.5; margin-bottom: 16px; padding: 12px; background: var(--surface); border-radius: var(--radius); border-left: 3px solid var(--accent); }
        .week-list { display: flex; flex-direction: column; gap: 10px; }
        .week-card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); overflow: hidden; }
        .week-card.current { border-color: var(--accent); }
        .week-card-header { display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; background: var(--surface2); font-family: 'Barlow Condensed', sans-serif; font-weight: 700; font-size: 1rem; letter-spacing: 0.5px; }
        .current-tag { background: var(--accent); color: #000; font-size: 0.65rem; font-weight: 900; padding: 2px 8px; border-radius: 20px; text-transform: uppercase; letter-spacing: 1px; }
        .week-sets-preview { padding: 10px 14px; display: flex; flex-wrap: wrap; gap: 6px; }
        .set-chip { background: var(--bg); border: 1px solid var(--border); border-radius: 6px; padding: 4px 10px; font-size: 0.78rem; font-weight: 600; color: var(--muted); }
        .set-chip span { color: var(--text); }
        .advance-btn { width: 100%; margin-top: 16px; padding: 14px; background: var(--accent2); border: none; border-radius: var(--radius); color: #fff; font-family: 'Barlow Condensed', sans-serif; font-size: 1.1rem; font-weight: 900; letter-spacing: 1px; text-transform: uppercase; cursor: pointer; transition: opacity 0.15s; }
        .advance-btn:hover { opacity: 0.85; }

        /* History */
        .session-card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); margin-bottom: 10px; overflow: hidden; }
        .session-header { display: flex; justify-content: space-between; align-items: flex-start; padding: 12px 14px; cursor: pointer; transition: background 0.1s; }
        .session-header:hover { background: var(--surface2); }
        .session-header-left { flex: 1; }
        .session-date { font-family: 'Barlow Condensed', sans-serif; font-size: 1rem; font-weight: 900; letter-spacing: 0.5px; color: var(--text); text-transform: uppercase; }
        .session-meta { font-size: 0.75rem; color: var(--muted); margin-top: 2px; display: flex; align-items: center; flex-wrap: wrap; gap: 4px; }
        .session-exercise-pills { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 8px; }
        .ex-pill { background: var(--surface2); border: 1px solid var(--border); border-radius: 20px; padding: 2px 8px; font-size: 0.7rem; font-weight: 700; color: var(--muted); font-family: 'Barlow Condensed', sans-serif; letter-spacing: 0.3px; }
        .session-chevron { color: var(--muted); font-size: 0.7rem; padding-left: 8px; padding-top: 2px; }
        .session-detail { border-top: 1px solid var(--border); padding: 10px 14px; display: flex; flex-direction: column; gap: 12px; }
        .hist-exercise-block {}
        .hist-exercise-name { font-family: 'Barlow Condensed', sans-serif; font-size: 0.95rem; font-weight: 900; letter-spacing: 0.5px; text-transform: uppercase; color: var(--text); margin-bottom: 6px; }
        .hist-sets-row { display: flex; flex-wrap: wrap; gap: 6px; }
        .hist-set-chip { display: flex; align-items: center; gap: 4px; background: var(--surface2); border: 1px solid var(--border); border-radius: 8px; padding: 5px 10px; }
        .hist-set-pct { font-family: 'Barlow Condensed', sans-serif; font-size: 0.75rem; font-weight: 700; color: var(--muted); }
        .hist-set-reps { font-family: 'Barlow Condensed', sans-serif; font-size: 1rem; font-weight: 900; color: var(--green); }
        .hist-set-weight { font-size: 0.7rem; color: var(--muted); }
        .hist-set-diff { font-size: 0.55rem; }
        .diff-dot-easy { color: var(--green); }
        .diff-dot-hard { color: #facc15; }
        .diff-dot-max  { color: var(--accent2); }

        /* Setup */
        .setup-section { margin-bottom: 24px; }
        .setup-section h3 { font-family: 'Barlow Condensed', sans-serif; font-size: 1.1rem; font-weight: 900; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 10px; color: var(--muted); }
        .setup-lift-row { display: flex; justify-content: space-between; align-items: center; padding: 12px 14px; background: var(--surface); border-radius: 8px; margin-bottom: 6px; border: 1px solid var(--border); }
        .setup-lift-name { font-family: 'Barlow Condensed', sans-serif; font-weight: 700; font-size: 1.05rem; display: flex; align-items: center; gap: 8px; }
        .setup-input-row { display: flex; align-items: center; gap: 8px; }
        .setup-rm-input { width: 80px; background: var(--surface2); border: 1px solid var(--border); border-radius: 6px; color: var(--text); font-size: 1rem; font-weight: 600; padding: 6px 10px; outline: none; text-align: center; transition: border-color 0.15s; }
        .setup-rm-input:focus { border-color: var(--accent); }
        .setup-unit { font-size: 0.8rem; color: var(--muted); }
        .epley-hint { font-size: 0.75rem; color: var(--muted); background: var(--surface); border-radius: 8px; padding: 10px 12px; line-height: 1.5; border-left: 3px solid var(--accent2); }
        .epley-hint strong { color: var(--text); }

        /* Toast */
        .toast { position: fixed; bottom: 80px; left: 50%; transform: translateX(-50%); background: var(--accent); color: #000; font-weight: 700; font-family: 'Barlow Condensed', sans-serif; font-size: 0.95rem; letter-spacing: 0.5px; padding: 10px 20px; border-radius: 20px; z-index: 100; white-space: nowrap; animation: fadeUp 0.2s ease; }
        @keyframes fadeUp { from { opacity: 0; transform: translateX(-50%) translateY(10px); } to { opacity: 1; transform: translateX(-50%) translateY(0); } }

        /* Empty */
        .empty { text-align: center; color: var(--muted); padding: 40px 20px; font-size: 0.9rem; line-height: 1.6; }
        .empty strong { color: var(--text); display: block; font-size: 1.1rem; margin-bottom: 4px; }

        /* Timer */
        .timer-view { padding-top: 8px; }
        .timer-mode-toggle { display: flex; background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 4px; margin-bottom: 28px; gap: 4px; }
        .mode-btn { flex: 1; padding: 8px; background: none; border: none; border-radius: 7px; color: var(--muted); font-family: 'Barlow Condensed', sans-serif; font-size: 1rem; font-weight: 700; letter-spacing: 0.5px; text-transform: uppercase; cursor: pointer; transition: all 0.15s; }
        .mode-btn.active { background: var(--surface2); color: var(--accent); }
        .sw-wrapper { display: flex; flex-direction: column; align-items: center; gap: 32px; }
        .sw-display { display: flex; align-items: flex-end; gap: 4px; line-height: 1; }
        .sw-time { font-family: 'Barlow Condensed', sans-serif; font-size: 5.5rem; font-weight: 900; letter-spacing: -2px; color: var(--text); }
        .sw-colon { color: var(--accent); }
        .sw-cent { font-family: 'Barlow Condensed', sans-serif; font-size: 2rem; font-weight: 600; color: var(--muted); padding-bottom: 10px; }
        .cd-wrapper { display: flex; flex-direction: column; align-items: center; gap: 20px; }
        .cd-ring-container { position: relative; width: 200px; height: 200px; }
        .cd-ring { width: 100%; height: 100%; }
        .cd-display { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; }
        .cd-time { font-family: 'Barlow Condensed', sans-serif; font-size: 3.2rem; font-weight: 900; letter-spacing: -1px; }
        .cd-colon { color: var(--accent); }
        .cd-done-text { font-family: 'Barlow Condensed', sans-serif; font-size: 1.6rem; font-weight: 900; color: var(--accent2); text-align: center; letter-spacing: 1px; line-height: 1.2; animation: pulse 0.6s ease infinite alternate; }
        @keyframes pulse { from { opacity: 1; } to { opacity: 0.4; } }
        .cd-presets { display: flex; gap: 8px; }
        .preset-btn { padding: 8px 14px; background: var(--surface); border: 1px solid var(--border); border-radius: 8px; color: var(--muted); font-family: 'Barlow Condensed', sans-serif; font-size: 0.95rem; font-weight: 700; cursor: pointer; transition: all 0.15s; }
        .preset-btn.active, .preset-btn:hover { background: var(--accent); color: #000; border-color: var(--accent); }
        .cd-custom { display: flex; align-items: center; gap: 6px; background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 8px 12px; }
        .cd-input { width: 48px; background: none; border: none; color: var(--text); font-family: 'Barlow Condensed', sans-serif; font-size: 1.3rem; font-weight: 700; text-align: center; outline: none; }
        .cd-input::placeholder { color: var(--border); }
        .cd-sep { color: var(--muted); font-size: 1.3rem; font-weight: 700; }
        .cd-set-btn { padding: 4px 12px; background: var(--surface2); border: 1px solid var(--border); border-radius: 6px; color: var(--accent); font-family: 'Barlow Condensed', sans-serif; font-size: 0.85rem; font-weight: 700; cursor: pointer; transition: background 0.15s; }
        .cd-set-btn:hover { background: var(--border); }
        .timer-controls { display: flex; gap: 12px; width: 100%; max-width: 260px; }
        .timer-btn { flex: 1; padding: 14px; border: none; border-radius: var(--radius); font-family: 'Barlow Condensed', sans-serif; font-size: 1.1rem; font-weight: 900; letter-spacing: 1px; text-transform: uppercase; cursor: pointer; transition: all 0.15s; }
        .timer-btn.secondary { background: var(--surface2); color: var(--muted); border: 1px solid var(--border); }
        .timer-btn.secondary:hover { color: var(--text); }
        .timer-btn.primary { background: var(--accent); color: #000; }
        .timer-btn.primary.running { background: var(--accent2); color: #fff; }
        .timer-btn.primary:hover { opacity: 0.85; }
        .timer-btn:disabled { opacity: 0.3; cursor: default; }

        /* Difficulty rating */
        .set-row-wrap { border-bottom: 1px solid #1a1a1a; }
        .set-row-wrap:last-child { border-bottom: none; }
        .set-row { display: grid; grid-template-columns: 50px 1fr 80px 80px; align-items: center; padding: 8px 16px; }
        .difficulty-row { display: flex; align-items: center; gap: 6px; padding: 0 16px 10px; }
        .difficulty-label { font-size: 0.7rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; color: var(--muted); margin-right: 2px; }
        .diff-btn { padding: 4px 12px; background: none; border: 1px solid var(--border); border-radius: 20px; color: var(--muted); font-family: 'Barlow Condensed', sans-serif; font-size: 0.85rem; font-weight: 700; cursor: pointer; transition: all 0.15s; letter-spacing: 0.5px; }
        .diff-btn:hover { border-color: var(--muted); color: var(--text); }
        .diff-btn.selected { font-weight: 900; }
        .hist-diff-badge { font-family: 'Barlow Condensed', sans-serif; font-size: 0.72rem; font-weight: 900; padding: 2px 8px; border-radius: 20px; text-transform: uppercase; letter-spacing: 0.5px; }
        .diff-easy { background: #14532d; color: var(--green); }
        .diff-hard { background: #422006; color: #facc15; }
        .diff-max  { background: #431407; color: var(--accent2); }

        /* Day selector */
        .day-selector { display: flex; gap: 6px; margin-bottom: 18px; overflow-x: auto; padding-bottom: 4px; }
        .day-selector::-webkit-scrollbar { display: none; }
        .day-btn { flex: 1; min-width: 72px; padding: 8px 6px; background: var(--surface); border: 1px solid var(--border); border-radius: 10px; color: var(--muted); font-family: 'Barlow Condensed', sans-serif; cursor: pointer; transition: all 0.15s; display: flex; flex-direction: column; align-items: center; gap: 2px; }
        .day-btn-label { font-size: 0.9rem; font-weight: 900; letter-spacing: 0.5px; text-transform: uppercase; }
        .day-btn-muscles { font-size: 0.6rem; font-weight: 600; letter-spacing: 0.3px; text-transform: uppercase; opacity: 0.6; line-height: 1.2; text-align: center; }
        .day-btn.active { background: var(--accent); border-color: var(--accent); color: #000; }
        .day-btn.active .day-btn-muscles { opacity: 0.7; }
        .day-btn.rest.active { background: var(--surface2); border-color: var(--muted); color: var(--muted); }
        .rest-day-card { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 60px 20px; gap: 8px; }
        .rest-day-icon { font-size: 3rem; }
        .rest-day-text { font-family: 'Barlow Condensed', sans-serif; font-size: 1.8rem; font-weight: 900; letter-spacing: 1px; color: var(--muted); text-transform: uppercase; }
        .rest-day-sub { font-size: 0.85rem; color: #444; }

        /* Split assignment */
        .split-day-btns { display: flex; gap: 6px; flex-wrap: wrap; }
        .split-day-btn { padding: 5px 12px; background: var(--surface2); border: 1px solid var(--border); border-radius: 20px; color: var(--muted); font-family: 'Barlow Condensed', sans-serif; font-size: 0.82rem; font-weight: 700; cursor: pointer; transition: all 0.15s; letter-spacing: 0.5px; }
        .split-day-btn:hover { border-color: var(--muted); color: var(--text); }
        .split-day-btn.active { background: var(--accent); border-color: var(--accent); color: #000; }
        .split-day-btn.hidden { display: none; }

        /* Progress */
        .progress-view { padding-top: 4px; }
        .pr-section-label { font-family: 'Barlow Condensed', sans-serif; font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: var(--muted); margin-bottom: 10px; }
        .pr-cards { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 20px; }
        .pr-card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 12px 14px; cursor: pointer; transition: border-color 0.15s; }
        .pr-card:hover { border-color: var(--accent); }
        .pr-lift-name { font-family: 'Barlow Condensed', sans-serif; font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; color: var(--muted); margin-bottom: 4px; }
        .pr-value { font-family: 'Barlow Condensed', sans-serif; font-size: 2rem; font-weight: 900; color: var(--accent); line-height: 1; }
        .pr-unit { font-size: 0.9rem; font-weight: 400; color: var(--muted); }
        .pr-sub { font-size: 0.65rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.5px; margin-top: 2px; }
        .pr-set-rm { font-size: 0.7rem; color: #444; margin-top: 4px; }

        .chart-lift-selector { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 12px; }
        .chart-lift-btn { padding: 5px 12px; background: var(--surface); border: 1px solid var(--border); border-radius: 20px; color: var(--muted); font-family: 'Barlow Condensed', sans-serif; font-size: 0.82rem; font-weight: 700; cursor: pointer; transition: all 0.15s; }
        .chart-lift-btn.active { background: var(--accent); border-color: var(--accent); color: #000; }
        .chart-card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 14px; }
        .chart-mode-toggle { display: flex; background: var(--surface2); border-radius: 8px; padding: 3px; gap: 3px; margin-bottom: 14px; }
        .chart-mode-btn { flex: 1; padding: 6px; background: none; border: none; border-radius: 6px; color: var(--muted); font-family: 'Barlow Condensed', sans-serif; font-size: 0.82rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; cursor: pointer; transition: all 0.15s; }
        .chart-mode-btn.active { background: var(--surface); color: var(--text); }
        .chart-stat-row { display: flex; gap: 16px; margin-bottom: 10px; }
        .chart-stat { display: flex; flex-direction: column; gap: 2px; }
        .chart-stat-val { font-family: 'Barlow Condensed', sans-serif; font-size: 1.4rem; font-weight: 900; line-height: 1; }
        .chart-stat-label { font-size: 0.65rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.5px; }
        .chart-x-labels { display: flex; justify-content: space-between; padding-top: 4px; }
        .chart-x-labels span { font-size: 0.65rem; color: var(--muted); }

        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: var(--border); border-radius: 2px; }
      `}</style>

      <div className="app-header">
        <div className="app-header-logo">
          <svg viewBox="0 0 3162.16 1105.02" height="36" xmlns="http://www.w3.org/2000/svg" style={{display:"block"}}>
            <g transform="scale(8.108108108108109) translate(10, 10)">
              <g transform="matrix(0.15512783465251326,0,0,0.15512783465251326,-57.658717248844205,-3.2887119882836062)" fill="#f0ba3e"><g><path d="M943.1,583.3c-15.8-9.8-32.6-18.6-49.9-25.3c-38-14.9-62.5-40.8-72.5-81.1c-7.8-31.4-29.1-49-59.1-59.5c-22.9-8-45.4-12.2-67.6-12.3c-22.3,0.1-44.8,4.4-67.6,12.3c-30,10.5-51.3,28.1-59.1,59.5c-10,40.2-34.5,66.2-72.5,81.1c-17.3,6.8-34,15.5-49.9,25.3c-28.4,17.6-37.6,42-29.6,74.8c2.2,9,5.5,18,9.7,26.3c23.3,46.6,85.1,96.9,156.6,84.5c6.2-1.1,14-2.6,22.6-4.5c59.2-12.6,120.3-12.6,179.5,0c8.6,1.8,16.4,3.4,22.6,4.5c71.5,12.4,133.3-38,156.6-84.5c4.2-8.3,7.5-17.3,9.7-26.3C980.7,625.3,971.5,600.9,943.1,583.3z"/><path d="M691.2,158.1c0.9,0,1.9-0.1,2.8-0.1s1.9,0.1,2.8,0.1c12.5,0.4,22.4-12.7,21.6-28.4c-1.9-34.4-12.4-74.1-23.9-106v-2.5c-0.2,0.4-0.3,0.8-0.4,1.3c-0.1-0.4-0.3-0.8-0.4-1.3v2.5c-11.5,31.9-22.1,71.7-23.9,106C668.8,145.4,678.8,158.5,691.2,158.1z"/><ellipse cx="694" cy="275.2" rx="69" ry="103.2"/><path d="M392.8,365.7c3.7-1.8,7.4-3.7,11-5.5c5.7-2.8,8.9-9,7.9-15.3c-2.2-13.8-4.7-27.9-5.3-42c-0.7-17.6,1.6-35.4,2.6-53.4c-24.1,20.3-39.5,67.8-37,104.1C372.7,364,383.6,370.3,392.8,365.7z"/><path d="M523.9,219.1c3-1.1,6-2.2,9-3.3c8.1-2.9,13-11.3,11.7-19.8c-5.2-33.9,1.8-68.4,10.3-104.9c-34.8,28.1-52.5,75.9-55,109.6C499,213.8,511.7,223.5,523.9,219.1z"/><path d="M554.7,422.1c35.2-5.5,57.2-52.5,49.1-105.1c-8-52.6-43.1-90.7-78.2-85.3c-35.2,5.5-57.2,52.5-49.1,105.1C484.5,389.4,519.5,427.5,554.7,422.1z"/><path d="M465.3,544.4c31.5-11,43.9-58.2,27.7-105.4c-16.2-47.1-55-76.4-86.5-65.3s-43.9,58.2-27.7,105.4C395.1,526.1,433.8,555.4,465.3,544.4z"/><path d="M984.2,360.2c3.6,1.8,7.3,3.7,11,5.5c9.2,4.6,20.1-1.7,20.8-12.1c2.5-36.4-13-83.8-37-104.1c1,18,3.4,35.8,2.6,53.4c-0.6,14.1-3.1,28.2-5.3,42C975.4,351.2,978.6,357.4,984.2,360.2z"/><path d="M843.4,196c-1.3,8.6,3.6,16.9,11.7,19.8c3,1.1,6,2.2,9,3.3c12.2,4.4,24.9-5.3,24-18.3c-2.5-33.8-20.2-81.5-55-109.6C841.7,127.6,848.6,162.2,843.4,196z"/><path d="M833.3,422.1c35.2,5.5,70.2-32.7,78.2-85.3s-14-99.6-49.1-105.1c-35.2-5.5-70.2,32.7-78.2,85.3C776.2,369.5,798.2,416.6,833.3,422.1z"/><path d="M981.5,373.6c-31.5-11-70.3,18.2-86.5,65.3s-3.8,94.3,27.7,105.4c31.5,11.1,70.3-18.2,86.5-65.3C1025.4,431.9,1013,384.7,981.5,373.6z"/></g></g>
              <g transform="matrix(2.917833789793975,0,0,2.917833789793975,116.49859931311407,-18.01400269486456)" fill="#f0ba3e"><path d="M4.92 40 l-3.72 -3.72 l0 -20.56 l3.72 -3.72 l8.8 0 l3.72 3.72 l0 5.24 l-5.04 0 l0 -3.16 l-0.76 -0.76 l-4.64 0 l-0.76 0.76 l0 16.4 l0.76 0.76 l4.64 0 l0.76 -0.76 l0 -5.68 l-1.68 0 l-0.84 -0.56 l0 -4.48 l7.56 0 l0 12.8 l-3.72 3.72 l-8.8 0 z M19.84 40 l0 -4.48 l0.84 -0.56 l0 -17.92 l-0.84 -0.56 l0 -4.48 l12.8 0 l3.72 3.72 l0 10.2 l-2.16 2.2 l1.72 6.68 l1 0.72 l0 4.48 l-6.88 0 l0 -4.48 l0.72 -0.48 l-1.4 -5.4 l-3.64 0 l0 5.32 l0.84 0.56 l0 4.48 l-6.72 0 z M25.72 24.6 l4.84 0 l0.76 -0.76 l0 -6.04 l-0.76 -0.76 l-4.84 0 l0 7.56 z M38.96 40 l0 -3.92 l8.76 -19.04 l-3.16 0 l-0.56 0.84 l-4.48 0 l0 -5.88 l14.28 0 l0 3.92 l-8.76 19.04 l3.72 0 l0.56 -0.84 l4.48 0 l0 5.88 l-14.84 0 z M56.2 40 l0 -4.48 l0.84 -0.56 l0 -17.92 l-0.84 -0.56 l0 -4.48 l6.72 0 l0 4.48 l-0.84 0.56 l0 17.92 l2.8 0 l0.56 -0.84 l4.48 0 l0 5.88 l-13.72 0 z M72.32 40 l0 -4.48 l0.84 -0.56 l0 -17.92 l-0.84 -0.56 l0 -4.48 l14.56 0 l0 5.88 l-4.48 0 l-0.56 -0.84 l-3.64 0 l0 6.44 l6.44 0 l0 5.04 l-6.44 0 l0 6.44 l3.64 0 l0.56 -0.84 l4.48 0 l0 5.88 l-14.56 0 z"/></g>
            </g>
          </svg>
        </div>
        <div className="week-badge" onClick={() => setView("program")}>{currentWeek.label}</div>
      </div>

      <nav className="nav">
        {[["today","Today"],["program","Program"],["history","History"],["progress","Progress"],["timer","Timer"],["setup","Setup"]].map(([v, label]) => (
          <button key={v} className={`nav-btn${view === v ? " active" : ""}`} onClick={() => setView(v)}>{label}</button>
        ))}
      </nav>

      <div className="content">

        {/* ── TODAY ── */}
        {view === "today" && (
          <>
            {/* Day selector */}
            <div className="day-selector">
              {TRAINING_DAYS.map(d => (
                <button
                  key={d.id}
                  className={"day-btn" + (activeDay === d.id ? " active" : "") + (d.isRest ? " rest" : "")}
                  onClick={() => setActiveDay(d.id)}
                >
                  <span className="day-btn-label">{d.label}</span>
                  <span className="day-btn-muscles">{d.muscles}</span>
                </button>
              ))}
            </div>

            {/* Rest day */}
            {activeTrainingDay?.isRest && (
              <div className="rest-day-card">
                <div className="rest-day-icon">💤</div>
                <div className="rest-day-text">Rest Day</div>
                <div className="rest-day-sub">Recovery is part of the program.</div>
              </div>
            )}

            {/* Active training day */}
            {!activeTrainingDay?.isRest && (
              <>
                {liftsForActiveDay.length === 0 && (
                  <div className="empty" style={{paddingTop:24}}>
                    <strong>No lifts assigned to {activeTrainingDay?.label}.</strong>
                    Go to Setup → Training Split to assign exercises to this day.
                  </div>
                )}
                {liftsForActiveDay.map(lift => {
                  const isCustom = customExercises.some(e => e.name === lift);
                  return (
                    <LiftCard
                      key={lift}
                      lift={lift}
                      isCustom={isCustom}
                      program={program}
                      weekIdx={weekIdx}
                      oneRM={oneRMs[lift]}
                      setOneRM={v => handleSetOneRM(lift, v)}
                      history={history}
                      onLogSet={handleLogSet}
                      onLogDifficulty={handleLogDifficulty}
                    />
                  );
                })}
              </>
            )}
          </>
        )}

        {/* ── PROGRAM ── */}
        {view === "program" && (
          <>
            <div className="program-selector">
              {Object.keys(PROGRAMS).map(p => (
                <button key={p} className={`prog-btn${program === p ? " active" : ""}`} onClick={() => { setProgram(p); setWeekIdx(0); }}>{p}</button>
              ))}
            </div>
            <div className="prog-desc">{PROGRAMS[program].description}</div>
            <div className="week-list">
              {PROGRAMS[program].weeks.map((w, i) => (
                <div key={i} className={`week-card${weekIdx === i ? " current" : ""}`}>
                  <div className="week-card-header">
                    <span>{w.label}</span>
                    {weekIdx === i && <span className="current-tag">Current</span>}
                  </div>
                  <div className="week-sets-preview">
                    {w.sets.map((s, j) => (
                      <div key={j} className="set-chip"><span>{Math.round(s.pct * 100)}%</span> × {s.reps}</div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <button className="advance-btn" onClick={advanceWeek}>Complete Week → Advance</button>
          </>
        )}

        {/* ── HISTORY ── */}
        {view === "history" && (
          <>
            {histDates.length === 0 && (
              <div className="empty"><strong>No sessions logged yet.</strong>Head to Today and start logging sets.</div>
            )}
            {histDates.map(date => {
              const session = histByDate[date];
              const exercises = Object.keys(session.byExercise);
              const isExpanded = !!expandedSessions[date];

              // Difficulty summary across all sets in session
              const allSets = exercises.flatMap(e => session.byExercise[e]);
              const diffCounts = allSets.reduce((acc, s) => { if (s.difficulty) acc[s.difficulty] = (acc[s.difficulty]||0)+1; return acc; }, {});
              const topDiff = ["max","hard","easy"].find(d => diffCounts[d]);

              return (
                <div key={date} className="session-card">
                  {/* Session summary row — always visible */}
                  <div className="session-header" onClick={() => toggleSession(date)}>
                    <div className="session-header-left">
                      <div className="session-date">{date}</div>
                      <div className="session-meta">
                        {exercises.length} exercise{exercises.length !== 1 ? "s" : ""} · {allSets.length} set{allSets.length !== 1 ? "s" : ""}
                        {topDiff && (
                          <span className={"hist-diff-badge diff-" + topDiff} style={{marginLeft:6}}>
                            {topDiff.charAt(0).toUpperCase() + topDiff.slice(1)}
                          </span>
                        )}
                      </div>
                      {/* Exercise name pills — visible when collapsed */}
                      {!isExpanded && (
                        <div className="session-exercise-pills">
                          {exercises.map(ex => <span key={ex} className="ex-pill">{ex}</span>)}
                        </div>
                      )}
                    </div>
                    <div className="session-chevron">{isExpanded ? "▲" : "▼"}</div>
                  </div>

                  {/* Expanded detail — grouped by exercise */}
                  {isExpanded && (
                    <div className="session-detail">
                      {exercises.map(ex => {
                        const sets = session.byExercise[ex].sort((a,b) => a.setIdx - b.setIdx);
                        return (
                          <div key={ex} className="hist-exercise-block">
                            <div className="hist-exercise-name">{ex}</div>
                            <div className="hist-sets-row">
                              {sets.map((s, i) => (
                                <div key={i} className="hist-set-chip">
                                  <span className="hist-set-pct">{Math.round(s.pct * 100)}%</span>
                                  <span className="hist-set-reps">{s.reps ?? "—"}{typeof s.targetReps === "string" ? "+" : ""}</span>
                                  {s.weight && <span className="hist-set-weight">{s.weight}lb</span>}
                                  {s.difficulty && (
                                    <span className={"hist-set-diff diff-dot-" + s.difficulty} title={s.difficulty}>●</span>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </>
        )}

        {/* ── PROGRESS ── */}
        {view === "progress" && (
          <ProgressView
            history={history}
            oneRMs={oneRMs}
            allLifts={allLifts}
          />
        )}

        {/* ── TIMER ── */}
        {view === "timer" && <TimerView />}

        {/* ── SETUP ── */}
        {view === "setup" && (
          <>
            <div className="setup-section">
              <h3>Core Lifts</h3>
              {LIFTS.map(lift => (
                <div key={lift} className="setup-lift-row">
                  <span className="setup-lift-name">{lift}</span>
                  <div className="setup-input-row">
                    <input
                      type="number" className="setup-rm-input"
                      value={oneRMs[lift] ?? ""} placeholder="0"
                      onChange={e => handleSetOneRM(lift, Number(e.target.value))}
                    />
                    <span className="setup-unit">lb</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="setup-section">
              <h3>Custom Exercises</h3>
              {customExercises.map(ex => (
                <div key={ex.id} className="setup-lift-row">
                  <span className="setup-lift-name">
                    <span className="custom-tag">Custom</span>
                    {ex.name}
                  </span>
                  <div className="setup-input-row">
                    <input
                      type="number" className="setup-rm-input"
                      value={oneRMs[ex.name] ?? ""} placeholder="0"
                      onChange={e => handleSetOneRM(ex.name, Number(e.target.value))}
                    />
                    <span className="setup-unit">lb</span>
                    <button className="delete-ex-btn" onClick={() => handleDeleteExercise(ex.name, ex.id)} title="Remove">✕</button>
                  </div>
                </div>
              ))}
              {showAddEx ? (
                <AddExerciseForm onAdd={handleAddExercise} onCancel={() => setShowAddEx(false)} />
              ) : (
                <button className="add-ex-btn" onClick={() => setShowAddEx(true)}>+ Add Exercise</button>
              )}
            </div>

            <div className="setup-section">
              <h3>Training Split</h3>
              <p style={{fontSize:"0.8rem",color:"var(--muted)",marginBottom:12,lineHeight:1.5}}>
                Assign each exercise to a training day. Unassigned exercises won't appear in Today.
              </p>
              {allLifts.map(lift => (
                <div key={lift} className="setup-lift-row" style={{flexDirection:"column",alignItems:"flex-start",gap:8}}>
                  <span className="setup-lift-name" style={{fontSize:"1rem"}}>
                    {customExercises.some(e => e.name === lift) && <span className="custom-tag">Custom</span>}
                    {lift}
                  </span>
                  <div className="split-day-btns">
                    {TRAINING_DAYS.map(d => (
                      <button
                        key={d.id}
                        className={"split-day-btn" + (splitAssignments[lift] === d.id ? " active" : "") + (d.isRest ? " hidden" : "")}
                        onClick={() => handleAssignDay(lift, splitAssignments[lift] === d.id ? 0 : d.id)}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="setup-section">
              <h3>Don't know your 1RM?</h3>
              <div className="epley-hint">
                Use the <strong>Epley formula</strong>: if you can lift a weight for multiple reps, estimate your 1RM as:<br /><br />
                <strong>1RM = Weight × (1 + Reps ÷ 30)</strong><br /><br />
                Example: 185 lb × 5 reps → 185 × (1 + 5/30) = <strong>~216 lb</strong>
              </div>
            </div>
            <div className="setup-section">
              <h3>Program Progression</h3>
              <div className="prog-desc">
                After completing a full 4-week cycle, increase your 1RM by <strong>5 lb</strong> for upper body lifts and <strong>10 lb</strong> for lower body. Update it here and start the cycle again.
              </div>
            </div>
          </>
        )}
      </div>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
