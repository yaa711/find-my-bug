import { useRef, useLayoutEffect } from "react";
import { Icon } from "./Icons";
import type { Task, Case } from "./types";

export const lessons = {
  sort: {
    phrase: "set(numbers)",
    question: "Which operation could change how many times a number appears?",
    reason:
      "set() keeps one copy of each number. By the time sorted() runs, the duplicates are gone.",
    change: "Sort the list directly so every copy stays in the result.",
    brief: "Sort the numbers in ascending order. Keep every duplicate.",
  },
  first_index: {
    phrase: "return mid",
    question:
      "Could there be an earlier match to the left of the middle index?",
    reason:
      "Returning immediately stops at any match. An earlier one can still exist on the left.",
    change:
      "Move the upper bound left on a match. Check the first possible index after the loop.",
    brief:
      "Return the first index of the target in a sorted list, or −1 if it’s missing.",
  },
  max_subarray: {
    phrase: "current = 0",
    question:
      "If every number is negative, can a non-empty slice add up to zero?",
    reason: "Starting at zero lets an empty slice beat every negative sum.",
    change:
      "Start both sums at the first number and scan the rest of the list.",
    brief: "Find the largest sum of a non-empty run of consecutive numbers.",
  },
};
export function callFor(input: Case) {
  return `solve([${input.numbers.join(", ")}]${input.target !== undefined ? ", " + input.target : ""})`;
}

// Text tokens stay React text nodes, including comments and strings in drafts.
function paint(line: string) {
  const pattern =
    /(#[^\n]*|'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|\b(?:def|return|while|if|elif|else|for|in|and|or|is|not|try|with|except|from|as|import|class|pass|raise|yield|break|continue|True|False|None|solve|set|sorted|len|max|min|range|print|sum|int|float|list|tuple|str|dict|enumerate|zip|abs|[0-9]+)\b|[=<>+*/%-]+)/g;
  return line.split(pattern).map((x, i) => {
    if (i % 2 === 0) return x;
    const cls = x.startsWith("#")
      ? "comment"
      : /^['"]/.test(x)
        ? "literal"
        : x === "solve"
          ? "func"
          : /^(set|sorted|len|max|min|range|print|sum|int|float|list|tuple|str|dict|enumerate|zip|abs)$/.test(
                x,
              )
            ? "builtin"
            : /^\d/.test(x)
              ? "num"
              : /^\w/.test(x)
                ? "kw"
                : "op";
    return (
      <span className={cls} key={i}>
        {x}
      </span>
    );
  });
}

// Compare the two short, fixed teaching functions only.
function changes(task: Task) {
  const a = task.buggy.trimEnd().split("\n"),
    b = task.correct.trimEnd().split("\n");
  const common = Array.from({ length: a.length + 1 }, () =>
    Array<number>(b.length + 1).fill(0),
  );
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      common[i][j] =
        a[i] === b[j]
          ? 1 + common[i + 1][j + 1]
          : Math.max(common[i + 1][j], common[i][j + 1]);
  const rows = [];
  let i = 0,
    j = 0;
  while (i < a.length || j < b.length) {
    if (a[i] === b[j]) {
      rows.push({ line: b[j], mark: String(j + 1), cls: "" });
      i++;
      j++;
    } else if (
      i < a.length &&
      (j === b.length || common[i + 1][j] >= common[i][j + 1])
    )
      rows.push({ line: a[i++], mark: "−", cls: "removed" });
    else rows.push({ line: b[j++], mark: "+", cls: "added" });
  }
  return rows.map(({ line, mark, cls }, index) => (
    <div key={index} data-line={mark} className={"program-line " + cls}>
      {paint(line)}
    </div>
  ));
}

type Props = {
  task: Task;
  code: string;
  editing: boolean;
  busy: boolean;
  compare: boolean;
  hint: number;
  setHint: (n: number) => void;
  onEdit: (s: string) => void;
  failing?: Case;
  draftNote?: string;
};

export function Editor({
  task,
  code,
  editing,
  busy,
  compare,
  hint,
  setHint,
  onEdit,
  failing,
  draftNote,
}: Props) {
  const area = useRef<HTMLTextAreaElement>(null);
  const painted = useRef<HTMLDivElement>(null);
  const note = useRef<HTMLDivElement>(null);
  const lesson = lessons[task.id as keyof typeof lessons];
  const lines = (editing ? code : code.trimEnd()).split("\n");
  const suspect = hint ? lines.findIndex((l) => l.includes(lesson.phrase)) : -1;
  useLayoutEffect(() => {
    const el = area.current,
      mirror = painted.current;
    if (!editing || !el || !mirror) return;
    const resize = () => {
      el.style.height = "1px";
      el.style.height =
        Math.ceil(
          Math.max(mirror.getBoundingClientRect().height, el.scrollHeight),
        ) + "px";
      el.scrollTop = 0;
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(mirror);
    return () => observer.disconnect();
  }, [editing, code]);
  useLayoutEffect(() => {
    if (editing) area.current?.focus();
    else if (hint) note.current?.focus();
  }, [editing, hint]);
  return (
    <div className={editing ? "code-space writing" : "code-space"}>
      <div className="editable-area">
        <div
          className="paint"
          ref={painted}
          aria-hidden={editing}
          tabIndex={editing ? undefined : 0}
          aria-label={
            editing ? undefined : compare ? "Example changes" : "Python example"
          }
        >
          {compare
            ? changes(task)
            : lines.map((line, i) => {
                const match = i === suspect,
                  [left, right] = line.split(lesson.phrase);
                return (
                  <div
                    key={i}
                    data-line={i + 1}
                    className={match ? "program-line pointed" : "program-line"}
                  >
                    {match ? (
                      <>
                        {paint(left)}
                        <mark>{paint(lesson.phrase)}</mark>
                        {paint(right)}
                      </>
                    ) : line ? (
                      paint(line)
                    ) : (
                      <br />
                    )}
                  </div>
                );
              })}
        </div>
        {editing && (
          <textarea
            ref={area}
            className="live-draft"
            rows={1}
            aria-label="Your Python draft"
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            wrap="soft"
            spellCheck={false}
            readOnly={busy}
            value={code}
            onChange={(e) => onEdit(e.target.value)}
            onKeyDown={(e) => {
              if (
                busy ||
                e.key !== "Enter" ||
                e.ctrlKey ||
                e.metaKey ||
                e.nativeEvent.isComposing
              )
                return;
              const el = e.currentTarget,
                before =
                  code.slice(0, el.selectionStart).split("\n").at(-1) ?? "";
              const indent =
                (before.match(/^[ \t]*/)?.[0] ?? "") +
                (before.trimEnd().endsWith(":") ? "    " : "");
              if (indent) {
                e.preventDefault();
                el.setRangeText(
                  "\n" + indent,
                  el.selectionStart,
                  el.selectionEnd,
                  "end",
                );
                onEdit(el.value);
              }
            }}
          />
        )}
      </div>
      {compare ? (
        <div className="annotation change">
          <Icon name="code" />
          <p>{lesson.change}</p>
        </div>
      ) : hint > 0 ? (
        <div className="annotation teach" tabIndex={-1} ref={note}>
          <Icon name="bulb" />
          <div>
            <strong>
              {hint === 1
                ? suspect >= 0
                  ? `Look at line ${suspect + 1}`
                  : "Hint"
                : "Why this fails"}
            </strong>
            <p>{hint === 1 ? lesson.question : lesson.reason}</p>
            {hint === 1 && (
              <button className="explain-more" onClick={() => setHint(2)}>
                Explain this line <Icon name="right" size={14} />
              </button>
            )}
          </div>
          <button
            className="ib"
            onClick={() => setHint(0)}
            aria-label="Close explanation"
          >
            <Icon name="close" />
          </button>
        </div>
      ) : editing ? (
        <div className="draft-status">
          <Icon name="edit" size={16} />
          <span>{draftNote}</span>
        </div>
      ) : failing ? (
        <div className="call">
          <span>
            <Icon name="terminal" size={16} />
            Failing call
          </span>
          <code>{paint(callFor(failing))}</code>
        </div>
      ) : null}
    </div>
  );
}
