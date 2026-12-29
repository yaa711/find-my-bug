import { useEffect, useRef, useState } from "react";
import { download, errorMessage, request } from "./api";
import { Icon } from "./Icons";
import { Editor, lessons } from "./Editor";
import { History, Evidence, Checked } from "./Evidence";
import { Guide, Settings, defaults, valid } from "./Panels";
import { RunDetails, STATUS } from "./Results";
import type { Health, Report, Task, Verification } from "./types";

type Mode = "demo" | "custom" | "compare";
const icons = {
  sort: "sort",
  first_index: "search",
  max_subarray: "wave",
} as const;
const shortcut = (
  <kbd aria-hidden="true">
    {navigator.platform.includes("Mac") ? "⌘" : "Ctrl"} ↵
  </kbd>
);

export function Workbench({
  tasks,
  initialHealth,
}: {
  tasks: Task[];
  initialHealth: Health;
}) {
  const [task, setTask] = useState(tasks[0]);
  const [health, setHealth] = useState(initialHealth);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [variant, setVariant] = useState<"buggy" | "correct">("buggy");
  const [mode, setMode] = useState<Mode>("demo");
  const [settings, setSettings] = useState(defaults);
  const [options, setOptions] = useState(settings);
  const [example, setExample] = useState(variant);
  const [report, setReport] = useState<Report | null>(null);
  const [verified, setVerified] = useState<Verification | null>(null);
  const [showCheck, setShowCheck] = useState(false);
  const [index, setIndex] = useState(0);
  const [hint, setHint] = useState(0);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<"run" | "verify" | null>(null);
  const [guide, setGuide] = useState(false);
  const config = useRef<HTMLDialogElement>(null);
  const results = useRef<HTMLElement>(null);
  const runButton = useRef<HTMLButtonElement>(null);
  const busy = !!pending;
  const editing = mode === "custom";
  const compare = mode === "compare";
  const runner = health.runner.available;
  const draft = drafts[task.id] ?? task[variant].trimEnd();
  const history = report?.shrink?.stable ? report.shrink : null;
  const last = (history?.steps.length ?? 1) - 1;
  const frame = history?.steps[index] ?? report?.failure;
  const checked = showCheck ? verified : null;
  const demoFailure =
    report?.status === "wrong_answer" &&
    report.source.mode === "demo" &&
    report.source.variant === "buggy";
  const showingLesson = demoFailure && !editing && !compare && !checked;
  const trail = !!history && history.steps.length > 1 && !compare && !checked;
  const lesson = lessons[task.id as keyof typeof lessons];
  const configValid = valid(options);
  const customReady =
    runner && !!draft.trim() && new TextEncoder().encode(draft).length <= 24000;
  const canRun = !busy && (!editing || customReady);
  const displayed = editing
    ? draft
    : compare || checked?.source.mode === "demo"
      ? task.correct
      : task[variant];
  const ranDraft =
    report?.source.mode === "custom" && report.source.code === draft;
  const draftNote = checked
    ? "Showing results for the last checked draft."
    : ranDraft
      ? "The results match this draft."
      : report?.source.mode === "custom"
        ? "Draft changed. Results still show the previous run."
        : verified?.source.mode === "custom"
          ? "Showing the original example results. Run your draft to check it again."
          : !runner
            ? "Your draft hasn’t run. Start Docker and check the runner."
            : "Your draft hasn’t run.";
  const checkCustom =
    editing && !!report?.failure && report.status !== "infrastructure_error";

  function reset(next = task) {
    setTask(next);
    setMode("demo");
    setReport(null);
    setVerified(null);
    setHint(0);
    setIndex(0);
    setShowCheck(false);
    setError("");
    setVariant("buggy");
  }
  function changeMode(next: Mode) {
    if (next === "custom" && drafts[task.id] === undefined)
      setDrafts((prev) => ({ ...prev, [task.id]: draft }));
    setMode(next);
    setShowCheck(false);
    setError("");
    if (next === "compare") setIndex(last);
  }
  function changeDraft(code: string) {
    setDrafts((prev) => ({ ...prev, [task.id]: code }));
    setShowCheck(false);
  }
  async function refresh() {
    try {
      setHealth(await request<Health>("health"));
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }
  async function run() {
    if (!canRun) return;
    setPending("run");
    setError("");
    try {
      const data = await request<Report>("run", {
        task: task.id,
        mode: editing ? "custom" : "demo",
        variant,
        ...(editing ? { code: draft } : {}),
        seed: Number(settings.seed),
        count: Number(settings.count),
        shrink_budget: Number(settings.budget),
        strategy: settings.strategy,
        profile: settings.profile,
      });
      setReport(data);
      setVerified(null);
      setShowCheck(false);
      setHint(0);
      setIndex(data.shrink?.stable ? data.shrink.steps.length - 1 : 0);
      if (data.status === "infrastructure_error") void refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(null);
    }
  }
  async function check() {
    if (!report || busy || (!compare && !editing) || (editing && !customReady))
      return;
    setPending("verify");
    setError("");
    try {
      const result = await request<Verification>("verify", {
        run_id: report.run_id,
        count: 100,
        ...(editing
          ? { mode: "custom", code: draft }
          : { mode: "demo", variant: "correct" }),
      });
      setVerified(result);
      setShowCheck(true);
      setIndex(last);
      if (!editing) setMode("demo");
      if (result.status === "infrastructure_error") void refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(null);
    }
  }
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (
        document.querySelector("dialog[open]") ||
        e.key !== "Enter" ||
        (!e.ctrlKey && !e.metaKey) ||
        e.isComposing ||
        guide
      )
        return;
      e.preventDefault();
      // Only the actual test button owns this shortcut. Never advance a lesson.
      if (!e.repeat) runButton.current?.click();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [guide]);
  useEffect(() => {
    if (
      !busy &&
      (report || checked) &&
      window.matchMedia("(max-width:800px)").matches
    )
      results.current?.scrollIntoView({ block: "nearest" });
  }, [report, checked, busy]);

  const fixLink = (
    <button
      className={!runner && (editing || hint) ? "main-btn" : "hint"}
      disabled={busy}
      onClick={() => changeMode("compare")}
    >
      <Icon name="code" size={17} />
      See a fix
    </button>
  );
  const editLink = (
    <button
      className={runner ? "main-btn" : "hint"}
      disabled={busy}
      onClick={() => changeMode("custom")}
    >
      <Icon name="edit" size={17} />
      {drafts[task.id] !== undefined
        ? "Edit draft"
        : runner
          ? "Edit a copy"
          : "Edit a draft"}
    </button>
  );
  const runAction = (
    <button
      ref={runButton}
      disabled={!canRun}
      onClick={run}
      className="main-btn"
    >
      <Icon name="play" size={17} />
      {pending === "run"
        ? "Testing…"
        : editing
          ? "Run my code"
          : "Find a failing case"}
      {shortcut}
    </button>
  );
  const checkAction = (
    <button
      ref={runButton}
      disabled={busy || (editing && !customReady)}
      onClick={check}
      className="main-btn"
    >
      <Icon name={editing ? "play" : "check"} size={17} />
      {pending === "verify"
        ? "Checking…"
        : editing
          ? "Run my code"
          : "Check fix"}
      {shortcut}
    </button>
  );
  function actions() {
    if (checked)
      return (
        <>
          <button
            className="hint"
            onClick={() => changeMode(report!.source.mode)}
          >
            <Icon name="reset" />
            Review failure
          </button>
          {checked.status === "passed" &&
          checked.regression?.status === "passed" ? (
            <button
              className="soft"
              onClick={() =>
                reset(tasks[(tasks.indexOf(task) + 1) % tasks.length])
              }
            >
              Next problem
              <Icon name="right" />
            </button>
          ) : (
            <button className="soft" onClick={() => changeMode("custom")}>
              Edit draft
            </button>
          )}
        </>
      );
    if (compare)
      return (
        <>
          <button
            className="hint"
            disabled={busy}
            onClick={() => changeMode(report!.source.mode)}
          >
            <Icon name="back" />
            Original code
          </button>
          {checkAction}
        </>
      );
    if (editing && !runner && checkCustom)
      return (
        <>
          <button className="hint" onClick={() => changeMode("demo")}>
            Back to example
          </button>
          {fixLink}
        </>
      );
    if (editing)
      return (
        <>
          {report?.failure && report.status !== "infrastructure_error" ? (
            fixLink
          ) : (
            <button
              className="hint"
              disabled={busy}
              onClick={() => changeMode("demo")}
            >
              Back to example
            </button>
          )}
          {checkCustom ? checkAction : runAction}
        </>
      );
    if (showingLesson) {
      if (!hint)
        return (
          <>
            {fixLink}
            <button className="main-btn" onClick={() => setHint(1)}>
              <Icon name="bulb" size={17} />
              Get a hint
            </button>
          </>
        );
      return runner ? (
        <>
          {fixLink}
          {editLink}
        </>
      ) : (
        <>
          {editLink}
          {fixLink}
        </>
      );
    }
    return runAction;
  }
  const replay = trail && (
    <History
      key={report!.run_id}
      shrink={history!}
      index={index}
      select={setIndex}
      disabled={busy}
    />
  );
  return (
    <div className="workbench">
      <header className="mast">
        <div className="bounds">
          <div className="brand">
            <img src="/favicon.svg" alt="" width={36} height={36} />
            Find My Bug
          </div>
          <nav aria-label="Problems">
            {tasks.map((item) => (
              <button
                className="topic"
                key={item.id}
                disabled={busy}
                aria-pressed={item.id === task.id}
                onClick={() => {
                  if (item.id !== task.id) reset(item);
                  setGuide(false);
                }}
              >
                <Icon name={icons[item.id as keyof typeof icons]} />
                {item.name}
              </button>
            ))}
          </nav>
          <button
            className="help"
            aria-label="How it works"
            disabled={busy}
            onClick={() => setGuide(!guide)}
          >
            <Icon name="book" />
            <span>How it works</span>
          </button>
        </div>
      </header>
      {guide ? (
        <Guide onBack={() => setGuide(false)} />
      ) : (
        <main className="bounds">
          <section className="brief">
            <div>
              <h1>{task.name}</h1>
              <p>{lesson.brief}</p>
            </div>
            {task.id === "sort" ? (
              <img
                className="keys"
                src="/sorting.svg"
                alt="Sorting 3, 1, 3 gives 1, 3, 3. Both threes stay in the list."
              />
            ) : (
              <div className="worked">
                <code>
                  {task.id === "first_index"
                    ? "[1, 3, 3], target = 3"
                    : "[−2, 3, −1, 2]"}
                </code>
                <Icon name="arrow" />
                <code>{task.id === "first_index" ? "1" : "4"}</code>
              </div>
            )}
          </section>
          {error && (
            <div className="error-banner" role="alert">
              {error}
              <button
                className="ib"
                onClick={() => setError("")}
                aria-label="Dismiss"
              >
                <Icon name="close" />
              </button>
            </div>
          )}
          <div className="bench">
            <section className="editor">
              <div className="bar">
                {compare ? (
                  <h2>
                    <Icon name="code" />
                    Example fix
                  </h2>
                ) : (
                  <div
                    className={
                      checked?.source.mode === "demo" || variant === "correct"
                        ? "source-tabs working"
                        : "source-tabs"
                    }
                  >
                    <button
                      disabled={busy}
                      aria-pressed={!editing}
                      onClick={() => {
                        if (editing) changeMode("demo");
                      }}
                    >
                      {checked?.source.mode === "demo" || variant === "correct"
                        ? "Working example"
                        : "Example"}
                    </button>
                    <button
                      disabled={busy}
                      aria-pressed={editing}
                      onClick={() => {
                        if (!editing) changeMode("custom");
                      }}
                    >
                      Your code
                    </button>
                  </div>
                )}
                <div className="language">
                  <span className="lang">
                    <img width={17} height={17} src="/python.svg" alt="" />
                    Python 3
                  </span>
                  <button
                    className="ib"
                    aria-label="Advanced settings"
                    title="Advanced settings"
                    disabled={busy}
                    onClick={() => {
                      setOptions(settings);
                      setExample(variant);
                      config.current?.showModal();
                    }}
                  >
                    <Icon name="sliders" />
                  </button>
                </div>
              </div>
              <Editor
                task={task}
                code={displayed}
                busy={busy}
                editing={editing}
                compare={compare && demoFailure}
                hint={showingLesson ? hint : 0}
                setHint={setHint}
                onEdit={changeDraft}
                draftNote={draftNote}
                failing={
                  !compare &&
                  !checked &&
                  frame &&
                  report?.source.mode === "demo"
                    ? frame.input
                    : undefined
                }
              />
              {editing && (
                <div className="runner">
                  <code>{task.signature}</code>
                  {!runner && (
                    <>
                      <p>
                        {health.runner.reason} Built-in examples remain
                        available.
                      </p>
                      <button
                        className="hint"
                        disabled={busy}
                        onClick={refresh}
                      >
                        Check again
                      </button>
                    </>
                  )}
                  {runner && !customReady && (
                    <p>Enter a complete solve function up to 24,000 bytes.</p>
                  )}
                  {checkCustom && runner && (
                    <p>
                      Run my code checks the final failure and 100 separate
                      inputs. Repeated checks use the same set.{" "}
                      <button disabled={!canRun} onClick={run}>
                        Start a new search
                      </button>
                    </p>
                  )}
                </div>
              )}
            </section>
            <section className="output" ref={results} aria-label="Test results">
              <div className="bar">
                <h2>
                  <Icon name="terminal" size={19} />
                  {compare
                    ? "Before the fix"
                    : checked
                      ? "Fix check"
                      : editing && report?.source.mode === "demo"
                        ? "Example results"
                        : !editing && report?.source.mode === "custom"
                          ? "Previous draft results"
                          : "Test results"}
                </h2>
                {report && (
                  <button
                    className="ib"
                    disabled={busy}
                    aria-label="Reset example"
                    title="Reset example"
                    onClick={() => reset()}
                  >
                    <Icon name="reset" />
                  </button>
                )}
              </div>
              <div className="result-content" aria-live="polite">
                {busy ? (
                  <div className="empty">
                    <h3>
                      {pending === "verify"
                        ? "Checking your fix…"
                        : "Looking for a failing case…"}
                    </h3>
                    <p>
                      {editing
                        ? "Your function runs in isolated containers. This can take about a minute."
                        : "Testing the built-in example."}
                    </p>
                  </div>
                ) : checked ? (
                  <Checked value={checked} />
                ) : frame && report ? (
                  <Evidence record={frame} report={report} />
                ) : report ? (
                  <div className="empty">
                    <h3>{STATUS[report.status]}</h3>
                    <p>
                      {report.tested} of {report.requested} inputs tested. Other
                      inputs could still fail.
                    </p>
                  </div>
                ) : (
                  <div className="empty">
                    <img className="lens" src="/lens.svg" alt="" />
                    <h3>Which input breaks this code?</h3>
                    <p>
                      {editing
                        ? "Run your function to look for a failing input."
                        : "Try the example to find a small input that gives the wrong answer."}
                    </p>
                  </div>
                )}
              </div>
              {!busy && replay}
              <div className="next-foot">{actions()}</div>
            </section>
          </div>
          <div className="footline">
            <span>
              <Icon name={editing ? "edit" : "book"} size={15} />
              {editing ? "Draft kept until reload" : "Built-in example"}
            </span>
            {report ? (
              <button
                className="hint"
                disabled={busy}
                onClick={() =>
                  download(`find-my-bug-${report.run_id.slice(0, 8)}.json`, {
                    ...report,
                    verification: verified,
                  })
                }
              >
                <Icon name="download" size={16} />
                Export results
              </button>
            ) : (
              <span>
                <i />
                Local practice
              </span>
            )}
          </div>
          {report && (
            <RunDetails
              key={report.run_id}
              report={report}
              verification={verified}
            />
          )}
        </main>
      )}
      <dialog ref={config} aria-label="Advanced settings">
        <div className="modal-head">
          <h2>Advanced settings</h2>
          <button
            className="ib"
            aria-label="Close settings"
            onClick={() => config.current?.close()}
          >
            <Icon name="close" />
          </button>
        </div>
        <label className="example-select">
          Choose an example
          <select
            value={example}
            onChange={(e) => setExample(e.target.value as typeof variant)}
          >
            <option value="buggy">Buggy example</option>
            <option value="correct">Correct example</option>
          </select>
        </label>
        <p>
          Switching examples clears the current results and keeps your draft.
        </p>
        <Settings value={options} onChange={setOptions} busy={busy} />
        <button
          className="main-btn"
          disabled={!configValid}
          onClick={() => {
            if (example !== variant) {
              reset();
              setVariant(example);
            }
            setSettings(options);
            config.current?.close();
          }}
        >
          Done
        </button>
      </dialog>
    </div>
  );
}
