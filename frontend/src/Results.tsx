import { useState } from "react";

import { Icon } from "./Icons";
import type { Case, Failure, Report, Status, Verification } from "./types";
export const STATUS: Record<Status, string> = {
  passed: "No errors found in these tests",
  wrong_answer: "Found a failing case",
  exception: "Execution error",
  timeout: "Execution timed out",
  invalid_output: "Invalid output",
  infrastructure_error: "Runner unavailable",
  incomplete: "Tests incomplete",
};
const STOP: Record<string, string> = {
  local_fixed_point: "Local fixed point reached",
  budget_exhausted: "Reduction budget exhausted",
  time_limit: "Time limit reached",
  unstable_failure: "Failure is not reproducible",
  infrastructure_error: "Reduction stopped because the runner failed",
};
const PROMPTS = [
  { id: "failure_only", label: "Failure only" },
  { id: "original", label: "Original input" },
  { id: "reduced", label: "Reduced input" },
];
function InputView({
  value,
  compact = false,
}: {
  value: Case;
  compact?: boolean;
}) {
  return (
    <div className={compact ? "array-view compact" : "array-view"}>
      <span className="array-bracket">[</span>
      {value.numbers.length ? (
        value.numbers.map((number, index) => (
          <span className="array-number" key={index}>
            {number}
          </span>
        ))
      ) : (
        <span className="muted">empty</span>
      )}
      <span className="array-bracket">]</span>
      {value.target !== undefined ? (
        <span className="target-value">target = {value.target}</span>
      ) : null}
    </div>
  );
}
function Output({ value }: { value: unknown }) {
  return <code>{JSON.stringify(value) ?? "No return value"}</code>;
}
export function RunDetails({
  report,
  verification,
}: {
  report: Report;
  verification: Verification | null;
}) {
  const [error, setError] = useState("");
  const [prompt, setPrompt] = useState("reduced");
  const [copied, setCopied] = useState(false);
  const reduction = report.shrink;
  const failure = report.failure;
  const reduced = reduction?.reduced;
  const originalSize = failure?.input.numbers.length ?? 0;
  const finalSize = reduced?.input.numbers.length ?? originalSize;
  const change = originalSize
    ? Math.round((1 - finalSize / originalSize) * 100)
    : 0;
  const activePrompt = report.prompts[prompt] ? prompt : "original";
  const hasPrompts = Object.keys(report.prompts).length > 0;
  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(report.prompts[activePrompt]);
      setCopied(true);
    } catch {
      setError(
        "Clipboard access is unavailable. Select the prompt and copy it manually.",
      );
    }
  }
  return (
    <div className="results">
      {error && <p role="alert">{error}</p>}
      <details className="test-details">
        <summary>Test details and how the input got smaller</summary>
        <p className="evidence-note" data-testid="recorded-settings">
          Recorded strategy:{" "}
          {report.strategy === "single" ? "Single deletion" : "Block deletion"}{" "}
          + value simplification
          {" · "}Generator:{" "}
          {report.profile === "demo" ? "Teaching demo" : "Evaluation"}
          {" · "}Total candidate calls: {report.candidate_calls} (including
          failure confirmations).
        </p>
        <div className="stats-grid">
          <Metric
            label="Inputs tested"
            value={String(report.tested)}
            detail={`Budget: ${report.requested} calls`}
          />
          <Metric
            label="Original → reduced size"
            value={failure ? `${originalSize} → ${finalSize}` : "\u2014"}
            detail={
              failure ? `${change}% fewer elements` : "No counterexample found"
            }
          />
          <Metric
            label="Reduction calls"
            value={String(reduction?.calls ?? 0)}
            detail={
              reduction
                ? `Budget: ${reduction.budget} calls`
                : "Reduction not started"
            }
          />
          <Metric
            label="Elapsed time"
            value={
              report.elapsed_ms < 1000
                ? `${report.elapsed_ms.toFixed(0)} ms`
                : `${(report.elapsed_ms / 1000).toFixed(1)} s`
            }
            detail={`Seed ${report.seed}`}
          />
        </div>
        <p className="evidence-note">
          Recorded source: {report.source.provenance} ·{" "}
          {report.source.mode === "demo"
            ? "fixed trusted function"
            : "Python code in Docker"}{" "}
          · SHA-256 {report.source.sha256.slice(0, 12)}. Editing the code above
          does not change this result.
        </p>
        {failure ? (
          <div className="panel failing-example">
            <div className="eyebrow">Original input</div>
            <InputView value={failure.input} />
            <ResultPair record={failure} />
          </div>
        ) : null}
        {reduction ? (
          <section className="panel trace-panel">
            <div className="panel-heading">
              <h2>
                <Icon name="layers" /> Reduction trace
              </h2>
              <span className="trace-state">
                {STOP[reduction.stop_reason] ?? reduction.stop_reason}
              </span>
            </div>
            <div className="trace-list">
              {reduction.steps.map((step, i) => (
                <div className="trace-row" key={i}>
                  <span className="trace-index">
                    {String(i).padStart(2, "0")}
                  </span>
                  <div className="trace-description">
                    <strong>{step.reason}</strong>
                    <InputView value={step.input} compact />
                  </div>
                  <span className="trace-proof">
                    {i === 0 ? "Original failure" : "Still failing"}
                  </span>
                </div>
              ))}
            </div>
            <details className="attempt-details">
              <summary>
                All reduction attempts ({reduction.attempts.length})
              </summary>
              <p className="field-help">
                Skipped inputs do not consume calls. Accepted reductions have a
                separate confirmation call. This trace describes reduction
                decisions.
              </p>
              <p>
                Complexity (length, absolute-value sum including target):{" "}
                {JSON.stringify(reduction.original_measure)} →{" "}
                {JSON.stringify(reduction.reduced_measure)}
              </p>
              <ol className="attempt-list">
                {reduction.attempts.map((attempt, index) => (
                  <li key={index}>
                    <strong>{attempt.decision.replaceAll("_", " ")}</strong>
                    {" · "}
                    {attempt.reason}
                    {" · "}
                    {attempt.call === null
                      ? "Skipped"
                      : `Call ${attempt.call} · ${attempt.elapsed_ms.toFixed(1)} ms`}
                    <pre>{JSON.stringify(attempt.input)}</pre>
                    {attempt.status ? (
                      <span>
                        {STATUS[attempt.status]} · Expected:{" "}
                        <Output value={attempt.expected} /> · Actual:{" "}
                        <Output value={attempt.actual} />
                      </span>
                    ) : null}
                  </li>
                ))}
              </ol>
            </details>
            <div className="trace-footer">
              {!reduction.stable
                ? "Stability was not confirmed for this run. "
                : ""}
              {reduction.claim}
            </div>
          </section>
        ) : null}
      </details>
      {hasPrompts ? (
        <details className="model-details">
          <summary>Copy repair feedback (optional)</summary>
          <section className="panel feedback-panel">
            <div className="panel-heading">
              <h2>
                <Icon name="copy" /> Repair feedback for the model
              </h2>
              <span className="muted">Copy manually · No API calls</span>
            </div>
            <div className="feedback-body">
              <div className="prompt-tabs" aria-label="Feedback condition">
                {PROMPTS.filter((item) => report.prompts[item.id]).map(
                  (item) => (
                    <button
                      key={item.id}
                      className={activePrompt === item.id ? "active" : ""}
                      aria-pressed={activePrompt === item.id}
                      onClick={() => {
                        setPrompt(item.id);
                        setCopied(false);
                      }}
                    >
                      {item.label}
                    </button>
                  ),
                )}
                <button className="copy-button" onClick={copyPrompt}>
                  <Icon name={copied ? "check" : "copy"} size={15} />{" "}
                  {copied ? "Copied" : "Copy prompt"}
                </button>
              </div>
              <textarea
                aria-label="Repair prompt"
                className="prompt-text"
                readOnly
                value={report.prompts[activePrompt]}
              />
              <p className="field-help">
                Use a fresh conversation for each condition. Keep the model and
                settings fixed, and retain all responses.
              </p>
            </div>
          </section>
        </details>
      ) : null}
      <details className="source-details">
        <summary>Inspect the exact executed source and provenance</summary>
        <p>{report.source.provenance}</p>
        <pre>{report.source.code}</pre>
        <code>{report.source.sha256}</code>
        {verification && (
          <>
            <h3>Last fix checked</h3>
            <p>{verification.source.provenance}</p>
            <pre>{verification.source.code}</pre>
            <code>{verification.source.sha256}</code>
            <p>
              Previous failure check{" "}
              {verification.regression?.status === "passed"
                ? "passed"
                : verification.regression
                  ? STATUS[verification.regression.status].toLowerCase()
                  : "unavailable"}
              . {verification.passed} of {verification.tested} separate tests
              passed.
            </p>
            <p>
              Verification seed {verification.seed}. Overlap with prior inputs:{" "}
              {verification.overlap_count}. Requested {verification.requested}{" "}
              inputs.
            </p>
            <p>{verification.claim}</p>
          </>
        )}
      </details>
    </div>
  );
}
function Metric({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="metric">
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </div>
  );
}
function ResultPair({ record }: { record: Failure }) {
  return (
    <div className="output-pair">
      <div>
        <span>Expected</span>
        <Output value={record.expected} />
      </div>
      <div>
        <span>Actual output</span>
        <Output value={record.actual} />
      </div>
      {record.message ? <p>{record.message}</p> : null}
    </div>
  );
}
