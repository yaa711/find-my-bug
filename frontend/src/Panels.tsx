import { Icon } from "./Icons";
export const defaults = {
  strategy: "block",
  profile: "demo",
  seed: "42",
  count: "100",
  budget: "100",
};
type Options = typeof defaults;
export function valid({ seed, count, budget }: Options) {
  return (
    [seed, count, budget].every((v) => /^\d+$/.test(v)) &&
    Number(seed) <= 4294967295 &&
    Number(count) >= 1 &&
    Number(count) <= 500 &&
    Number(budget) <= 500
  );
}
export function Settings({
  value,
  onChange,
  busy,
}: {
  value: Options;
  onChange: (v: Options) => void;
  busy: boolean;
}) {
  const { strategy, profile, seed, count, budget } = value;
  const setStrategy = (strategy: string) => onChange({ ...value, strategy });
  const setProfile = (profile: string) => onChange({ ...value, profile });
  const setSeed = (seed: string) => onChange({ ...value, seed });
  const setCount = (count: string) => onChange({ ...value, count });
  const setBudget = (budget: string) => onChange({ ...value, budget });
  return (
    <section className="settings">
      {" "}
      <label htmlFor="strategy">Reduction strategy</label>
      <select
        id="strategy"
        value={strategy}
        disabled={busy}
        onChange={(e) => setStrategy(e.target.value as "single" | "block")}
      >
        <option value="single">Single deletion + value simplification</option>
        <option value="block">Block deletion + value simplification</option>
      </select>
      <p className="field-help">
        Both strategies use the same value transformations and failure checks.
      </p>
      <label htmlFor="profile">Input generation</label>
      <select
        id="profile"
        value={profile}
        disabled={busy}
        onChange={(e) => setProfile(e.target.value as "demo" | "evaluation")}
      >
        <option value="demo">Teaching demo</option>
        <option value="evaluation">Evaluation</option>
      </select>
      <p className="field-help">
        Evaluation uses seeded random inputs and generic boundaries, without the
        teaching examples.
      </p>
      <label htmlFor="seed">Random seed</label>
      <input
        id="seed"
        type="number"
        min="0"
        max="4294967295"
        value={seed}
        disabled={busy}
        onChange={(e) => setSeed(e.target.value)}
      />
      <p className="field-help">Same seed. Same generated inputs.</p>
      <div className="number-fields">
        <div>
          <label htmlFor="count">Search budget</label>
          <input
            id="count"
            type="number"
            min="1"
            max="500"
            disabled={busy}
            value={count}
            onChange={(e) => setCount(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="budget">Reduction budget</label>
          <input
            id="budget"
            type="number"
            min="0"
            max="500"
            disabled={busy}
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
          />
        </div>
      </div>
      <p className="field-help">
        Maximum evaluations: 1–500 for search, 0–500 for reduction.
      </p>
      {!valid(value) && (
        <p role="alert">Check the integer ranges before running.</p>
      )}
    </section>
  );
}
export function Guide({ onBack }: { onBack: () => void }) {
  return (
    <div className="page-content guide">
      <div className="eyebrow">GETTING STARTED</div>
      <h1>A small input makes a bug easier to see.</h1>
      <p className="guide-intro">
        Practice sorting, binary search, and maximum subarray problems in
        Python. Start with a built-in example or write a draft. You only need
        Docker to run your own code.
      </p>
      {[
        [
          "01",
          "Read the problem and try some code",
          "Use the example to get started, or choose Your code and fill in the solve function. Check the problem's rules and example output first.",
        ],
        [
          "02",
          "Compare the answers",
          "Click Find a failing case. If we find a wrong answer, we try smaller inputs that still fail. Compare the expected and actual results. Replay the steps or ask for a hint. A different search might find a smaller input.",
        ],
        [
          "03",
          "Make a change and check your fix",
          "Choose See a fix and Check fix, or edit Your code and select Run my code. We recheck the final failure and test 100 separate inputs. Repeated checks use the same set. Other inputs could still fail.",
        ],
      ].map(([n, title, text]) => (
        <article className="guide-card" key={n}>
          <span>{n}</span>
          <div>
            <h2>{title}</h2>
            <p>{text}</p>
          </div>
        </article>
      ))}
      <p>
        Curious about the algorithm? Open the test details after a run. The
        repository also includes paired reduction experiments and their
        limitations.
      </p>
      <button className="primary" onClick={onBack}>
        Back to practice <Icon name="arrow" />
      </button>
    </div>
  );
}
