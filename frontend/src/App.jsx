import React, { useState, useEffect } from "react";
import {
  Languages,
  LibraryBig,
  Plus,
  Brain,
  CalendarCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  Shell,
  Header,
  Stat,
  Panel,
  Field,
  Select,
  Empty,
  Badge,
  Meter,
  Loading,
  useResource,
  humanDate,
} from "./shared.jsx";
const nav = [
  { label: "Practice", icon: Brain },
  { label: "My vocabulary", icon: LibraryBig },
  { label: "Add a word", icon: Plus },
];
const levels = ["A1", "A2", "B1", "B2", "C1"];
const initial = { german: "", english: "", level: "B1", example: "" };
export default function App() {
  const [page, setPage] = useState("Practice"),
    [revealed, setRevealed] = useState(false),
    [level, setLevel] = useState("All"),
    [form, setForm] = useState(initial),
    [search, setSearch] = useState(""),
    [busy, setBusy] = useState(false),
    [skip, setSkip] = useState(null);
  const r = useResource("/deck"),
    d = r.data;
  const due =
    d?.cards.filter(
      (c) => c.due <= d.today && (level === "All" || c.level === level),
    ) || [];
  const card = due.find((c) => c.id !== skip) || due[0];
  useEffect(() => {
    setRevealed(false);
  }, [card?.id, page]);
  const change = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const add = async (e) => {
    e.preventDefault();
    if (await r.mutate("/cards", "POST", form)) {
      setForm(initial);
      setPage("My vocabulary");
      setLevel("All");
    }
  };
  const rate = async (rating) => {
    if (busy || !card) return;
    setBusy(true);
    if (await r.mutate("/cards/" + card.id + "/review", "POST", { rating })) {
      setSkip(card.id);
      setRevealed(false);
    }
    setBusy(false);
  };
  return (
    <Shell
      brand="WortWerk"
      tagline="Dein Deutschstudio"
      Icon={Languages}
      nav={nav}
      active={page}
      onNavigate={setPage}
      {...r}
      onReload={r.load}
    >
      {!d ? (
        r.loading ? (
          <Loading />
        ) : (
          <Empty text="Unable to load the workspace. Check the API and use the reload button." />
        )
      ) : (
        <>
          <Header
            title={page === "Practice" ? "Vokabeltraining" : page}
            description={
              page === "Practice"
                ? "Rate each answer to schedule your next review."
                : ""
            }
          >
            {page === "Practice" && (
              <button
                className="secondary"
                onClick={() => setPage("Add a word")}
              >
                <Plus size={16} /> New word
              </button>
            )}
          </Header>
          <div className="stats">
            <Stat
              label="Due today"
              value={d.due}
              icon={CalendarCheck}
              note="Cards ready for review"
            />
            <Stat
              label="Reviews today"
              value={d.reviewed_today}
              icon={Brain}
              note="All ratings count"
            />
            <Stat
              label="Long-term cards"
              value={d.mastered}
              icon={Sparkles}
              note="Interval of 14+ days"
            />
          </div>
          {page === "Practice" && (
            <div className="columns vocab-cols">
              <Panel
                title="Review session"
                detail={due.length + " due in this level"}
                action={
                  <Badge tone="accent">
                    {level === "All" ? "All levels" : level}
                  </Badge>
                }
              >
                <div className="flex" style={{ marginBottom: 18 }}>
                  {["All", ...levels].map((l) => (
                    <button
                      className={"chip " + (level === l ? "selected" : "")}
                      key={l}
                      onClick={() => {
                        setLevel(l);
                        setSkip(null);
                        setRevealed(false);
                      }}
                    >
                      {l}
                    </button>
                  ))}
                </div>
                {card ? (
                  <>
                    <div
                      className={"flashcard " + (revealed ? "revealed" : "")}
                    >
                      <div className="spread">
                        <Badge tone="accent">{card.level}</Badge>
                        <span className="small muted">
                          {revealed ? "ENGLISH" : "DEUTSCH"}
                        </span>
                      </div>
                      <div className="flashcenter">
                        <span className="small muted">
                          {revealed ? "Meaning" : "Recall the meaning"}
                        </span>
                        <h2>{revealed ? card.english : card.german}</h2>
                        {revealed && (
                          <>
                            <div className="muted">{card.german}</div>
                            {card.example && (
                              <p className="example">„{card.example}“</p>
                            )}
                          </>
                        )}
                      </div>
                      <div className="small muted">
                        Card {due.findIndex((c) => c.id === card.id) + 1} of{" "}
                        {due.length}
                      </div>
                    </div>
                    {!revealed ? (
                      <button
                        className="primary reveal-btn"
                        onClick={() => setRevealed(true)}
                      >
                        Reveal answer
                      </button>
                    ) : (
                      <div className="ratings">
                        {[
                          ["Again", "Today"],
                          ["Hard", "≥ 1 day"],
                          ["Good", "≥ 2 days"],
                          ["Easy", "≥ 4 days"],
                        ].map(([v, h]) => (
                          <button
                            className={"rating " + v.toLowerCase()}
                            disabled={busy}
                            onClick={() => rate(v)}
                            key={v}
                          >
                            <strong>{v}</strong>
                            <small>{h}</small>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="empty">
                    <CalendarCheck size={24} /> No cards due at this level.
                  </div>
                )}
              </Panel>
              <div className="stack">
                <Panel title="Vocabulary by level">
                  <div className="stack">
                    {levels.map((l) => {
                      const count = d.cards.filter((c) => c.level === l).length;
                      return (
                        <div key={l}>
                          <div className="spread small">
                            <strong>{l}</strong>
                            <span className="muted">{count} words</span>
                          </div>
                          <Meter
                            value={
                              d.cards.length
                                ? (count / d.cards.length) * 100
                                : 0
                            }
                          />
                        </div>
                      );
                    })}
                  </div>
                </Panel>
                <Panel title="Review intervals">
                  <div className="detail">
                    <p>
                      Reveal the answer, then rate how easily you recalled it.
                      Difficult words return sooner, while easy words receive
                      longer intervals.
                    </p>
                    <p className="section-gap">
                      Intervals are calculated using a basic multiplier, rather
                      than FSRS.
                    </p>
                  </div>
                </Panel>
              </div>
            </div>
          )}
          {page === "My vocabulary" && (
            <Panel
              title="Vocabulary library"
              detail={d.cards.length + " words saved"}
            >
              <div className="controls">
                <Field
                  label="Find a word"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="German or English"
                />
                <Select
                  label="Level"
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                >
                  {["All", ...levels].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </Select>
              </div>
              <div className="tablewrap">
                <table>
                  <thead>
                    <tr>
                      <th>German</th>
                      <th>Meaning</th>
                      <th>Level</th>
                      <th>Next review</th>
                      <th>Interval</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {d.cards
                      .filter(
                        (c) =>
                          (level === "All" || level === c.level) &&
                          (c.german + " " + c.english)
                            .toLowerCase()
                            .includes(search.toLowerCase()),
                      )
                      .map((c) => (
                        <tr key={c.id}>
                          <td>
                            <strong>{c.german}</strong>
                          </td>
                          <td>{c.english}</td>
                          <td>
                            <Badge tone="accent">{c.level}</Badge>
                          </td>
                          <td>{humanDate(c.due)}</td>
                          <td>{c.interval_days} days</td>
                          <td>
                            <button
                              className="iconbutton"
                              aria-label={"Delete " + c.german}
                              onClick={() => {
                                if (
                                  window.confirm(
                                    "Delete this card and its reviews?",
                                  )
                                )
                                  r.mutate("/cards/" + c.id, "DELETE");
                              }}
                            >
                              <Trash2 size={15} />
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
              {!d.cards.some(
                (c) =>
                  (level === "All" || level === c.level) &&
                  (c.german + " " + c.english)
                    .toLowerCase()
                    .includes(search.toLowerCase()),
              ) && <Empty text="No matching vocabulary." />}
            </Panel>
          )}
          {page === "Add a word" && (
            <div className="columns">
              <Panel title="Create flashcard">
                <form className="form" onSubmit={add}>
                  <Field
                    label="German word or phrase"
                    required
                    maxLength={100}
                    value={form.german}
                    onChange={(e) => change("german", e.target.value)}
                  />
                  <Field
                    label="English meaning"
                    required
                    maxLength={140}
                    value={form.english}
                    onChange={(e) => change("english", e.target.value)}
                  />
                  <Select
                    label="CEFR level (self-assigned)"
                    value={form.level}
                    onChange={(e) => change("level", e.target.value)}
                  >
                    {levels.map((l) => (
                      <option key={l}>{l}</option>
                    ))}
                  </Select>
                  <label>
                    Example sentence
                    <textarea
                      value={form.example}
                      onChange={(e) => change("example", e.target.value)}
                      maxLength={250}
                    />
                  </label>
                  <button className="primary">
                    <Plus size={17} /> Save flashcard
                  </button>
                </form>
              </Panel>
              <Panel title="A useful vocabulary card">
                <div className="callout">
                  <Badge tone="accent">B2</Badge>
                  <h2 style={{ marginTop: 10 }}>berücksichtigen</h2>
                  <p>to take into account</p>
                  <p style={{ marginTop: 10 }}>
                    Wir müssen alle Faktoren berücksichtigen.
                  </p>
                </div>
                <p className="detail section-gap">
                  Include an article for nouns and a sentence showing the word
                  in context.
                </p>
              </Panel>
            </div>
          )}
        </>
      )}
    </Shell>
  );
}
