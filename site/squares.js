// The site's square-pixel graphics, shared by the pages (home.js) and the build (icons, share images, README banner).

// Each row is a string of cells: "#" is ink, "o" is the green accent, "." is empty.
const ICONS = {
  tick: ".......o|......oo|o....oo.|oo..oo..|.oooo...|..oo....",
  rules: ".#######.|.#.....#.|.#.ooo.#.|.#.....#.|.#.ooo.#.|.#.....#.|.#.oo..#.|.#.....#.|.#######.",
  skills: ".....##..|....##...|...##....|..######.|.....oo..|....oo...|...oo....|..oo.....|..o......",
  agents: "...ooo...|...ooo...|...ooo...|....#....|.#######.|.#.....#.|###...###|###...###|###...###",
  guard: "####.####|#...#...#|#.......#|#.....o.#|#.o..o..#|#..oo...#|.#.....#.|..#...#..|...###...",
  spec: ".#######.|.#.....#.|.#.ooo.#.|.#.....#.|.#.###.#.|.#.....#.|.#.##..#.|.#.....#.|.#######.",
  factory: "#........|#...#...#|#..##..##|#.###.###|#########|#########|#o#o#o#o#|#########|#########",
  done: "#########|#.......#|#......o#|#.....o.#|#o...o..#|#.o.o...#|#..o....#|#.......#|#########",
  preview: ".........|..#####..|.#.....#.|#..ooo..#|#..ooo..#|#..ooo..#|.#.....#.|..#####..|.........",
  backup: "######...|#....#...|#..oooooo|#..o....o|#..o....o|####....o|...o....o|...o....o|...oooooo",
  undo: "..o......|.oo......|oooo####.|.oo.....#|..o.....#|........#|........#|...#####.|.........",
};

/** An icon as inline SVG. Empty columns on the left are cropped, so icons line up with the text below them. */
export function iconSvg(name) {
  if (!(name in ICONS)) throw new Error(`no icon named "${name}"`);
  const rows = ICONS[name].split("|");
  const left = Math.min(...rows.map((row) => row.search(/[#o]/)).filter((x) => x >= 0));
  const squares = rows.flatMap((row, y) => [...row].map((cell, x) => (cell === "." ? "" : `<rect x="${x * 10 + 0.7}" y="${y * 10 + 0.7}" width="8.6" height="8.6"${cell === "o" ? ' class="a"' : ""}/>`)));
  return `<svg data-icon="${name}" viewBox="${left * 10} 0 ${rows[0].length * 10} ${rows.length * 10}" aria-hidden="true">${squares.join("")}</svg>`;
}

export const FIELD = { width: 1440, height: 336 };

/** The closing picture: loose squares on the left fall into order on the right. Always the same squares. */
export function fieldSquares() {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const squares = [];
  for (let column = 0; column < 60; column++) {
    for (let row = 0; row < 14; row++) {
      const progress = column / 59;
      // How far below the soft top edge, which rises to the right.
      const depth = (row - 10.5 * (1 - progress) ** 1.15) / 5;
      const mess = Math.max(0, 1 - progress * 1.4) ** 1.2;
      if (random() > Math.min(1, 0.05 + depth * (0.45 + progress))) continue;
      const x = column * 24 + (random() - 0.5) * 130 * mess;
      const y = row * 24 + (random() - 0.5) * 90 * mess;
      const angle = (random() - 0.5) * 170 * mess;
      const strength = Math.min(0.92, Math.max(0.1, depth * 0.42));
      const accent = random() < 0.05 + progress * 0.2;
      squares.push({ x, y, angle, accent, progress, opacity: accent ? Math.min(1, strength + 0.25) : strength * 0.55 });
    }
  }
  return squares;
}

/** The closing picture's squares as SVG groups; `rectStyle` can add a style to each square. */
export function fieldSvg(rectStyle = () => "") {
  return fieldSquares()
    .map((s) => `<g transform="translate(${s.x.toFixed(1)} ${s.y.toFixed(1)}) rotate(${s.angle.toFixed(0)} 12 12)" opacity="${s.opacity.toFixed(2)}"><rect x="3" y="3" width="18" height="18"${s.accent ? ' class="a"' : ""}${rectStyle(s)}/></g>`)
    .join("");
}
