const paths = {
  sort: "M3 7h9M3 12h7M3 17h5M17 4v16m-4-4 4 4 4-4",
  search: "M17 10a7 7 0 1 0-14 0 7 7 0 0 0 14 0Zm-1 6 5 5",
  wave: "M3 19V9m6 10V5m6 14v-8m6 8V3",
  down: "m6 9 6 6 6-6",
  back: "m15 6-6 6 6 6",
  right: "m9 6 6 6-6 6",
  reset: "M3 4v6h6M3.5 10A8.5 8.5 0 1 1 6 18",
  sliders:
    "M3 7h3m4 0h11M3 17h11m4 0h3 M10.5 7a2.5 2.5 0 1 0-5 0 2.5 2.5 0 1 0 5 0M18.5 17a2.5 2.5 0 1 0-5 0 2.5 2.5 0 1 0 5 0",
  bulb: "M9 19h6m-5 3h4M8 16c0-2-3-3-3-7a7 7 0 0 1 14 0c0 4-3 5-3 7Z",
  shrink: "M3 4h18M6 10h12M9 16h6M11 21h2",
  edit: "m4 16 12-12a3 3 0 1 1 4 4L8 20l-5 1 1-5Zm10-10 4 4",
  help: "M21 12a9 9 0 1 0-18 0 9 9 0 1 0 18 0ZM9.25 9a2.84 2.84 0 1 1 4.05 2.5q-1.3.7-1.3 2m0 3h.02",
  pause: "M8 5v14m8-14v14",
  play: "m9 5 11 7-11 7V5Z",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  download: "M12 3v12m-5-5 5 5 5-5M5 16v5h14v-5",
  code: "m8 5-6 7 6 7m8-14 6 7-6 7m-3-16-2 18",
  check: "m5 12 4 4L19 6",
  copy: "M9 9h12v12H9zM15 9V3H3v12h6",
  book: "M12 5v16M3 3h5l4 2 4-2h5v16h-5l-4 2-4-2H3z",
  terminal:
    "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM6 9l3 3-3 3m6 0h5",
  layers: "m12 3 10 5-10 5L2 8l10-5Zm-9 10 9 5 9-5M3 18l9 5 9-5",
  close: "m6 6 12 12M6 18 18 6",
};
export function Icon({
  name,
  size = 18,
}: {
  name: keyof typeof paths;
  size?: number;
}) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={name === "play" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
