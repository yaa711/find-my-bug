import { useEffect, useRef, useState } from "react";
import { callFor } from "./Editor";
import { Icon } from "./Icons";
import { STATUS } from "./Results";
import type { Failure, Report, Shrink, Verification } from "./types";

function Values({
  value,
  kind = "",
  gaps = [],
}: {
  value: unknown;
  kind?: string;
  gaps?: number[];
}) {
  if (
    typeof value !== "number" &&
    (!Array.isArray(value) ||
      value.length > 64 ||
      !value.every((n) => typeof n === "number"))
  )
    return <code>{JSON.stringify(value) ?? "No return value"}</code>;
  const list = Array.isArray(value);
  return (
    <div className="values">
      {list && <span className="bracket">[</span>}
      {(list ? value : [value]).map((number, i) => {
        if (kind === "actual" && gaps.includes(i))
          return (
            <span
              key={i}
              className="missing"
              aria-label={`Missing ${number}`}
              role="img"
            >
              <Icon name="close" size={17} />
            </span>
          );
        const color =
          kind === "expected" && (!list || gaps.includes(i))
            ? "want"
            : kind === "actual" && !list
              ? "wrong"
              : "";
        return (
          <span key={i} className={"value " + color}>
            {number}
          </span>
        );
      })}
      {list && <span className="bracket">]</span>}
    </div>
  );
}

export function Evidence({
  record,
  report,
}: {
  record: Failure;
  report: Report;
}) {
  const { expected, actual, input } = record;
  const demo = report.source.mode === "demo";
  const wrong = record.status === "wrong_answer";
  const known = demo && report.source.variant === "buggy" && wrong;
  // Only put holes in an array when removing repetitions exactly explains this recorded output.
  const missing =
    Array.isArray(expected) &&
    Array.isArray(actual) &&
    wrong &&
    JSON.stringify([...new Set(expected)]) === JSON.stringify(actual);
  const gaps = missing
    ? expected.flatMap((n, i) => (expected.indexOf(n) === i ? [] : [i]))
    : [];
  const issue = missing
    ? input.numbers.length === 2 && input.numbers.every((n) => n === 0)
      ? "The second zero is missing"
      : gaps.length === 1
        ? "One duplicate is missing"
        : "Repeated numbers are missing"
    : known && report.task === "first_index"
      ? "The search skipped the first match"
      : known && report.task === "max_subarray"
        ? "An empty slice isn’t allowed"
        : STATUS[record.status];
  const many = [input.numbers, actual, expected].some(
    (a) => Array.isArray(a) && a.length > 6,
  );
  return (
    <div className={many ? "evidence many" : "evidence"}>
      <h3>
        <span className="bad-flag">
          <Icon name="close" size={16} />
        </span>
        {issue}
      </h3>
      <div className="value-row">
        <span>Input</span>
        <div>
          <Values value={input.numbers} />
          {input.target !== undefined && (
            <code className="target-label">target = {input.target}</code>
          )}
        </div>
      </div>
      <div className="value-row">
        <span>
          <Icon name="check" size={16} />
          Expected
        </span>
        <Values value={expected} kind="expected" gaps={gaps} />
      </div>
      <div className="value-row">
        <span>
          <Icon name="close" size={16} />
          {demo ? "Example output" : "Your output"}
        </span>
        {wrong ? (
          <Values
            value={missing ? expected : actual}
            kind="actual"
            gaps={gaps}
          />
        ) : (
          <code>
            {record.status === "invalid_output"
              ? JSON.stringify(actual)
              : "No return value"}
          </code>
        )}
      </div>
      {record.message && <p>{record.message}</p>}
      {report.shrink?.stable &&
        report.shrink.stop_reason !== "local_fixed_point" && (
          <p>
            {report.shrink.stop_reason === "budget_exhausted"
              ? "Reduction budget exhausted."
              : report.shrink.stop_reason === "time_limit"
                ? "Time limit reached."
                : "The runner stopped."}{" "}
            Other reductions may be possible.
          </p>
        )}
      {report.shrink && !report.shrink.stable && (
        <p>The failure could not be confirmed. Showing the original input.</p>
      )}
    </div>
  );
}

function CheckFailure({ failure }: { failure: Failure }) {
  return (
    <div className="check-failure">
      <code>{callFor(failure.input)}</code>
      <p>
        Expected <code>{JSON.stringify(failure.expected)}</code>.{" "}
        {failure.status === "wrong_answer" ||
        failure.status === "invalid_output" ? (
          <>
            Received <code>{JSON.stringify(failure.actual)}</code>.
          </>
        ) : (
          STATUS[failure.status]
        )}
      </p>
      {failure.message && <p>{failure.message}</p>}
    </div>
  );
}

export function Checked({ value }: { value: Verification }) {
  const { regression, passed, tested, requested, status, source, failures } =
    value;
  const success =
    status === "passed" && (!regression || regression.status === "passed");
  return (
    <section className="passed" role="status">
      <div className={success ? "pass-title" : "alert-title"}>
        <Icon name={success ? "check" : "close"} />
        <h3>
          {success
            ? source.mode === "demo"
              ? "The working example passed"
              : "Your fix passed these tests"
            : "Check the results below"}
        </h3>
      </div>
      {regression && (
        <div className="pass-row">
          <span>Previous failing example</span>
          {regression.status === "passed" && (
            <code>{callFor(regression.input)}</code>
          )}
          <strong className={regression.status === "passed" ? "" : "failed"}>
            {regression.status === "passed"
              ? "Passed"
              : STATUS[regression.status]}
          </strong>
        </div>
      )}
      {regression && regression.status !== "passed" && (
        <CheckFailure failure={regression} />
      )}
      <div className="pass-row">
        <span>Unseen inputs</span>
        <strong className={status === "passed" ? "" : "failed"}>
          {passed} / {tested} passed
        </strong>
      </div>
      {tested !== requested && (
        <p>
          {tested} of {requested} requested tests completed.
        </p>
      )}
      {failures[0] && (
        <details>
          <summary>Inspect the first verification failure</summary>
          <CheckFailure failure={failures[0]} />
        </details>
      )}
      <p>
        {success
          ? "Other inputs could still fail."
          : status === "passed"
            ? "The previous input still fails."
            : STATUS[status]}
      </p>
    </section>
  );
}

function explain(shrink: Shrink, index: number) {
  const step = shrink.steps[index];
  if (!index) return "The original input gave the wrong answer.";
  const removed = step.reason.match(
    /^Remove (\d+) element\(s\) at index (\d+)/,
  );
  if (removed) {
    const amount = Number(removed[1]),
      at = Number(removed[2]),
      before = shrink.steps[index - 1].input.numbers;
    const what =
      amount === 1
        ? `the value ${before[at]} at index ${at}`
        : at + amount === before.length
          ? `the last ${amount} values`
          : at === 0
            ? `the first ${amount} values`
            : `${amount} values starting at index ${at}`;
    return `Removed ${what}. The input still failed.`;
  }
  if (
    step.reason === "Replace all values with zero" &&
    step.input.numbers.length === 2 &&
    JSON.stringify(step.actual) === "[0]"
  )
    return "Both numbers became zero. One copy still disappeared.";
  if (step.reason === "Replace all values with zero")
    return step.input.target !== undefined
      ? "The values and target became zero. The index was still wrong."
      : "Set all values to zero. The input still failed.";
  return step.reason + ". The input still failed.";
}

export function History({
  shrink,
  index,
  select,
  disabled,
}: {
  shrink: Shrink;
  index: number;
  select: (n: number) => void;
  disabled: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [playing, setPlaying] = useState(false);
  const row = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const steps = shrink.steps,
    last = steps.length - 1;
  const candidate =
    shrink.stop_reason === "local_fixed_point" &&
    shrink.attempts.find(
      (a) =>
        a.call !== null &&
        a.call > steps[last].call &&
        a.decision === "rejected" &&
        a.status === "passed",
    );
  function jump(n: number) {
    setPlaying(false);
    select(Math.max(0, Math.min(n, last)));
  }
  useEffect(() => {
    if (!playing || disabled) return;
    if (index >= last) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      select(index + 1);
      if (index + 1 === last) setPlaying(false);
    }, 1550);
    return () => window.clearTimeout(timer);
  }, [playing, index, last, select, disabled]);
  useEffect(() => {
    const bar = row.current,
      item = bar?.querySelector<HTMLElement>('[aria-current="step"]');
    if (bar && item)
      bar.scrollLeft =
        item.offsetLeft - (bar.clientWidth - item.offsetWidth) / 2;
  }, [index]);
  const startSize = steps[0].input.numbers.length;
  const sizes =
    startSize === steps[last].input.numbers.length
      ? "Values simplified"
      : `${startSize} values to ${steps[last].input.numbers.length}`;
  return (
    <section
      className={expanded ? "history expanded" : "history"}
      aria-label="Input reduction"
      onKeyDown={(e) => {
        if (!disabled && ["ArrowLeft", "ArrowRight"].includes(e.key)) {
          e.preventDefault();
          jump(index + (e.key === "ArrowLeft" ? -1 : 1));
        }
      }}
    >
      <button
        className="mobile-toggle"
        aria-expanded={expanded}
        disabled={disabled}
        onClick={() => {
          if (expanded) jump(last);
          setExpanded(!expanded);
        }}
      >
        <Icon name="shrink" size={17} />
        {sizes}
        <span>
          {expanded ? "Hide" : "Show"} steps
          <Icon name="down" size={15} />
        </span>
      </button>
      <div className="history-head">
        <h2>
          <Icon name="shrink" size={19} />
          How the input shrank
        </h2>
        <span className="lengths">{sizes}</span>
        <div className="arrows">
          <button
            className="ib"
            disabled={!index || disabled}
            aria-label="Previous input"
            onClick={() => jump(index - 1)}
          >
            <Icon name="back" size={16} />
          </button>
          <span>
            {index + 1} / {last + 1}
          </span>
          <button
            className="ib"
            disabled={index === last || disabled}
            aria-label="Next input"
            onClick={() => jump(index + 1)}
          >
            <Icon name="right" size={16} />
          </button>
        </div>
        <button
          className="movie"
          disabled={disabled}
          onClick={() => {
            if (index === last) select(0);
            setPlaying(!playing);
          }}
        >
          <Icon name={playing ? "pause" : "play"} size={15} />
          {playing ? "Pause" : "Replay"}
        </button>
      </div>
      <div className="sequence" ref={row}>
        {steps.map((s, i) => {
          const a = s.input.numbers,
            label =
              a.length > 6
                ? `[${a.slice(0, 2).join(", ")}, …, ${a.at(-1)}]`
                : `[${a.join(", ")}]`;
          return (
            <span className="step" key={i}>
              {i > 0 && <Icon name="arrow" size={16} />}
              <button
                disabled={disabled}
                title={callFor(s.input)}
                aria-label={`Step ${i + 1}, ${callFor(s.input)}`}
                aria-current={i === index ? "step" : undefined}
                onClick={() => jump(i)}
              >
                <code>
                  {label}
                  {s.input.target !== undefined &&
                    ` → target ${s.input.target}`}
                </code>
              </button>
            </span>
          );
        })}
      </div>
      <div className="step-caption">
        <span aria-live="polite">{explain(shrink, index)}</span>
        {candidate && index === last && (
          <button
            className="why-stop"
            onClick={() => dialog.current?.showModal()}
          >
            <Icon name="help" size={15} />
            Why stop here?
          </button>
        )}
      </div>
      {candidate && (
        <dialog ref={dialog} aria-label="Why stop here?">
          <div className="modal-head">
            <h2>Why stop here?</h2>
            <button
              className="ib"
              aria-label="Close"
              onClick={() => dialog.current?.close()}
            >
              <Icon name="close" />
            </button>
          </div>
          <p>
            Here’s a simpler input we tried. It passed, so we kept the failing
            input.
          </p>
          {[shrink.reduced, candidate].map((f, i) => (
            <div key={i} className="attempt">
              <div>
                <span className={i ? "did-pass" : "did-fail"}>
                  <Icon name={i ? "check" : "close"} />
                  {i ? "Passed" : "Failed"}
                </span>
                <code>{callFor(f.input)}</code>
              </div>
              <p>
                Expected <code>{JSON.stringify(f.expected)}</code> and got{" "}
                <code>{JSON.stringify(f.actual)}</code>.
              </p>
            </div>
          ))}
          <p className="meta">
            Other simplifications might find a smaller failure.
          </p>
        </dialog>
      )}
    </section>
  );
}
