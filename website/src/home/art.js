// One container ship, drawn twice from the same numbers: as line work and as steel. Every scene uses it.
// Ship units: stern x = 18, bow x = 1380, keel y = 300, waterline y = 236, deck y = 168.
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const HULL = "M18 168V204C20 234 44 262 98 274L128 300H1286C1326 300 1358 296 1361 283C1364 270 1340 263 1322 255L1317 238C1330 214 1356 182 1382 146H1296L1270 168Z";
const TIER = 12.4;
const W = 58;
// Each bay: left edge and number of tiers. The engine casing and the bridge stand in the gaps.
const BAYS = [[46, 4], [112, 5], ...[5, 6, 6, 7, 7, 7, 7, 6, 6, 6].map((t, i) => [266 + i * 65.4, t]), [1010, 5], [1075, 4], [1140, 3], [1205, 2]];
const TINTS = [0, 1, 2, 0, 3, 1, 2, 4, 0, 1, 3, 2, 0, 5, 1, 2, 0];
const top = (tiers) => 162 - tiers * TIER;
const cell = (x, t) => `M${x.toFixed(1)} ${top(t + 1).toFixed(1)}h${W}v${TIER - 1}h-${W}z`;

const windows = (x, y, n, w, gap, h) => range(n, (i) => `M${x + i * (w + gap)} ${y}h${w}v${h}h-${w}z`);
const HOUSE = "M934 168V30H994V168Z";
const BRIDGE = "M922 14H1008V31H922Z";
const FUNNEL = "M184 168V92H250V168Z";
const STACK = "M194 92L198 52H238L242 92Z";
const MAST = "M964 14V-22M952-8H976M956-15H972M218 52V34M1296 146V92M1296 100L1330 146";
const RUDDER = "M56 238H78L82 298H60Z";
const PROP = "M112 262C104 270 104 288 112 296M112 262C120 270 120 288 112 296M112 279H190";
const ENGINE = `M192 226H296V286H192Z${range(6, (i) => `M${199 + i * 16} 226V206H${210 + i * 16}V226`)}M192 246H296`;

/** The ship as steel, in the order it is built. Each entry is one part that can move by itself. */
const hullSolid = `<path d="${HULL}" fill="url(#steel)"/><g clip-path="url(#in-hull)"><path d="M0 236H1400V310H0Z" fill="var(--boot)"/><path d="M0 236H1400V239H0Z" fill="#fff" opacity=".55"/><path d="M0 146H1400V178H0Z" fill="url(#sheen)"/><path d="${range(22, (i) => `M${50 + i * 62} 140V300`)}M0 206H1400" stroke="#000" stroke-opacity=".2" stroke-width=".9" fill="none"/><path d="M0 264H1400V310H0Z" fill="#000" opacity=".16"/></g><path d="M1290 176v11m-6-4q6 9 12 0" stroke="#c7d0da" stroke-width="2" fill="none"/><text x="1180" y="212" font-family="Mona Sans" font-size="25" font-weight="650" fill="#eef2f6" letter-spacing=".5">main</text>`;
const bay = ([x, tiers], n) => range(tiers, (t) => `<path class="k${TINTS[(n * 5 + t * 3) % TINTS.length]}" d="${cell(x, t)}"/>`) + `<path d="M${x} ${top(tiers)}h${W}V162h-${W}z" fill="url(#ribs)"/><path d="M${x + W - 9} ${top(tiers)}h9V162h-9z" fill="#000" opacity=".13"/>`;
const casing = `<path d="${FUNNEL}" fill="url(#pale)"/><path d="${STACK}" fill="url(#steel)"/><path d="M196.500 68H239.500L241 80H195Z" fill="var(--blue)"/><path d="${windows(194, 104, 4, 8, 6, 5)}${windows(194, 122, 4, 8, 6, 5)}" fill="var(--glass)"/><path d="M236 92H250V168H236Z" fill="#000" opacity=".1"/>`;
const house = `<path d="${HOUSE}" fill="url(#pale)"/><path d="${BRIDGE}" fill="url(#pale)"/><path class="lamps" d="${windows(928, 18, 8, 7.500, 2, 7)}"/><path class="lamps" d="${[40, 54, 68, 82, 96, 110, 124].map((y) => windows(941, y, 5, 6, 4, 5)).join("")}"/><path d="M980 31H994V168H980Z" fill="#000" opacity=".1"/><path d="M934 31H994V35H934Z" fill="#000" opacity=".22"/>`;
const fittings = `<path d="${MAST}" stroke="var(--rig)" stroke-width="2.600" fill="none" stroke-linecap="round"/><path d="${RUDDER}" fill="var(--boot)"/><path d="${PROP}" stroke="#b08d57" stroke-width="3.500" fill="none"/><path d="M20 163H44M1236 163H1268M1298 141H1376M1272 163L1294 143" stroke="var(--rig)" stroke-width="1.400"/>`;
const solid = `${fittings}${hullSolid}${casing}${house}${BAYS.map(bay).join("")}`;

/** The ship as a drawing: heavy, medium and light lines. */
const lines = `<g class="light"><path clip-path="url(#in-hull)" d="${range(39, (i) => `M${32 + i * 35} 140V300`)}M90 286H1320M18 206H1330"/><path d="${BAYS.map(([x, t]) => range(5, (i) => `M${x + 9.700 * (i + 1)} ${top(t)}V162`)).join("")}"/><path d="${[40, 54, 68, 82, 96, 110, 124].map((y) => windows(941, y, 5, 6, 4, 5)).join("")}${windows(194, 104, 4, 8, 6, 5)}${windows(194, 122, 4, 8, 6, 5)}"/></g>
  <g class="medium"><path d="M22 236H1318M44 162H1262"/><path d="${BAYS.map(([x, t]) => range(t, (i) => cell(x, i))).join("")}"/><path d="${windows(928, 18, 8, 7.500, 2, 7)}"/><path d="${ENGINE}"/><path d="${PROP}"/><path d="${MAST}"/><path clip-path="url(#in-hull)" d="${[258, 462, 658, 854, 1002, 1140, 1270].map((x) => `M${x} 168V286`).join("")}"/></g>
  <g class="heavy"><path d="${HULL}"/><path d="${HOUSE}"/><path d="${BRIDGE}"/><path d="${FUNNEL}"/><path d="${STACK}"/><path d="${RUDDER}"/></g>`;

// The work lamp: the finished ship, seen only where the light falls.
const lamp = () => `<defs><radialGradient id="fall"><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><linearGradient id="ray" x1="0" y1="-620" x2="0" y2="120" gradientUnits="userSpaceOnUse"><stop stop-color="#ffe2b0" stop-opacity=".2"/><stop offset="1" stop-color="#ffe2b0" stop-opacity=".02"/></linearGradient><radialGradient id="pool"><stop stop-color="#ffe2b0" stop-opacity=".34"/><stop offset="1" stop-color="#ffe2b0" stop-opacity="0"/></radialGradient><mask id="beam" maskUnits="userSpaceOnUse" x="-300" y="-300" width="2000" height="900"><circle class="spot" r="230" fill="url(#fall)"/></mask></defs><g class="lit"><g class="air"><clipPath id="above-floor"><path d="M-3000-700H4000V312H-3000Z"/></clipPath><path class="ray" clip-path="url(#above-floor)" fill="url(#ray)"/><ellipse class="pool" cy="312" rx="300" ry="15" fill="url(#pool)"/></g><g mask="url(#beam)"><use href="#ship"/></g></g>`;

const BLOCKS = 9;
const blockX = (i) => (i * 1400) / BLOCKS;
const defs = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <linearGradient id="steel" x1="0" y1="0" x2="0" y2="1"><stop style="stop-color:var(--steel-1)"/><stop offset="1" style="stop-color:var(--steel-2)"/></linearGradient>
  <linearGradient id="pale" x1="0" y1="0" x2="1" y2="1"><stop style="stop-color:var(--pale-1)"/><stop offset="1" style="stop-color:var(--pale-2)"/></linearGradient>
  <linearGradient id="sheen" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".3"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="scan"><stop style="stop-color:var(--pass)" stop-opacity="0"/><stop offset="1" style="stop-color:var(--pass)" stop-opacity=".34"/></linearGradient>
  <linearGradient id="deep" x1="0" y1="0" x2="0" y2="1"><stop style="stop-color:var(--water)" stop-opacity=".96"/><stop offset=".55" style="stop-color:var(--water)"/><stop offset="1" style="stop-color:var(--bg)"/></linearGradient>
  <linearGradient id="dim" x1="0" y1="236" x2="0" y2="20" gradientUnits="userSpaceOnUse"><stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <mask id="mirror" maskUnits="userSpaceOnUse" x="0" y="-30" width="1400" height="268"><path d="M0-30H1400V236H0Z" fill="url(#dim)"/></mask>
  <pattern id="ribs" width="3.600" height="12.400" patternUnits="userSpaceOnUse"><path d="M.6 0V12.400" stroke="#000" stroke-opacity=".17" stroke-width="1"/><path d="M0 .4H3.600" stroke="#fff" stroke-opacity=".3" stroke-width=".8"/></pattern>
  <clipPath id="in-hull"><path d="${HULL}"/></clipPath>
  ${range(BLOCKS, (i) => `<clipPath id="block-${i}"><rect x="${blockX(i)}" y="120" width="${1400 / BLOCKS}" height="200"/></clipPath>`)}
  <g id="ship">${solid}</g><g id="hull-solid">${hullSolid}</g><g id="ship-lines">${lines}</g>
</defs></svg>`;

const tick = (x, y, r = 11) => `<g class="tick" transform="translate(${x} ${y})"><circle class="ring" r="${r}"/><g class="yes"><circle r="${r}"/><path d="M${-r * 0.42} 0l${r * 0.3} ${r * 0.36}L${r * 0.46} ${-r * 0.36}"/></g></g>`;
const mirrored = `<g mask="url(#mirror)" transform="matrix(1 0 0 -1 0 472)" opacity=".3"><use href="#ship"/></g>`;
const ripples = (y, w = 5000) => range(9, (i) => `<path d="M-1700 ${y + 5 + i * i * 1.500 + i * 4}H${w}" stroke-dasharray="${60 + i * 34} ${26 + i * 13} ${20 + i * 9} ${70 + i * 17}" stroke-dashoffset="${i * 87}"/>`);

const EXTRA = [[4, "duplicate"], [7, "dead code"], [10, "unused option"]];
const CHECKS = [[250, "lint"], [560, "types"], [870, "tests"], [1180, "build"]];
const LENSES = [[256, 224, "hidden errors"], [690, 214, "tests"], [1075, 214, "security"]];

function yard() {
  const note = (x, y, tx, ty, text, end) => `<g><circle cx="${x}" cy="${y}" r="3"/><path d="M${x} ${y}L${tx} ${ty}h${end ? -20 : 20}"/><text x="${tx + (end ? -28 : 28)}" y="${ty + 5}" text-anchor="${end ? "end" : "start"}">${text}</text></g>`;
  return `<g class="slip"><path d="M-1600 562H3200"/><path class="fine" d="${range(80, (i) => `M${-1600 + i * 60} 562v${i % 5 ? 6 : 12}`)}"/><path class="props" d="${range(20, (i) => `M${236 + i * 59} 550h20v12h-20z`)}"/></g>
  <g id="hull-move">
    <g class="drawing"><use href="#ship-lines"/></g>
    ${lamp()}
    <g class="parts"><g class="part" data-at="8">${fittings}</g>${range(BLOCKS, (i) => `<g class="part block" data-at="${i}"><g clip-path="url(#block-${i})"><use href="#hull-solid"/></g></g>`)}<g class="whole"><use href="#hull-solid"/></g>
      <g class="part" data-at="9">${casing}</g><g class="part" data-at="10">${house}</g>${BAYS.map((b, n) => `<g class="part" data-at="${10.500 + n * 0.5}">${bay(b, n)}</g>`).join("")}</g>
    <g class="extras">${EXTRA.map(([n, text]) => { const [x, t] = BAYS[n]; return `<g class="extra-part"><path class="k3" d="${cell(x, t)}"/><path d="M${x} ${top(t + 1)}h${W}v${TIER}h-${W}z" fill="url(#ribs)"/><path class="flag" d="M${x - 3} ${top(t + 1) - 3}h${W + 6}v${TIER + 5}h-${W + 6}z"/><text x="${x + W / 2}" y="${top(t + 1) - 14}" text-anchor="middle">${text}</text></g>`; }).join("")}</g>
    <g class="xray"><clipPath id="lens"><circle r="66"/><circle r="66"/><circle r="66"/></clipPath><g clip-path="url(#lens)"><path d="M0-80H1400V340H0Z" fill="var(--paper)"/><g class="drawing white"><use href="#ship-lines"/></g></g>${LENSES.map(([, , text]) => `<g class="lens"><circle r="66"/><path d="M0-66V-190"/><text y="-202" text-anchor="middle">${text}</text></g>`).join("")}</g>
    <g class="scanner"><path d="M-130-40H0V312H-130Z" fill="url(#scan)"/><path d="M0-46V322"/></g>
    <g class="stations">${CHECKS.map(([x, text]) => `${tick(x, 346)}<text x="${x + 21}" y="351">${text}</text>`).join("")}</g>
    <g class="notes">${note(836, 100, 806, 50, "skills", true)}${note(965, 20, 1010, -26, "sub-agents")}${note(1352, 178, 1392, 214, "checks").replace("h20", "h0").replace(/x="1420" y="219" text-anchor="start"/, 'x="1392" y="236" text-anchor="middle"')}${note(700, 300, 730, 344, "rules")}</g>
  </g>
  <g class="sea"><path d="M-1700 486H5000V900H-1700Z" fill="url(#deep)" class="body"/><g class="over" id="wake">${mirrored}</g><path class="surface" d="M-1700 486H5000"/><g class="ripples">${ripples(486)}</g></g>`;
}

// The gate, side view. The leaf lifts only when the checks pass.
function lock() {
  const truss = (x, w) => `<path d="M${x} 40V330M${x + w} 40V330${range(7, (i) => `M${x} ${44 + i * 40}L${x + w} ${84 + i * 40}M${x + w} ${44 + i * 40}L${x} ${84 + i * 40}M${x} ${44 + i * 40}H${x + w}`)}"/>`;
  return `<g class="far-wall"><path d="M-400 212H2400M-400 226H2400"/></g>
  <g class="truss back">${truss(1012, 26)}</g>
  <g id="caller"><g transform="translate(0 108.400) scale(.6)"><use href="#ship"/></g></g>
  <clipPath id="slot"><path d="M960 58H1120V340H960Z"/></clipPath><g clip-path="url(#slot)"><g class="leaf"><path class="plate" d="M1016 112H1034V300H1016Z"/><path d="${range(9, (i) => `M1016 ${122 + i * 21}H1034`)}"/><path class="cable" d="M1025 112V-140"/></g></g>
  <path d="M-1700 250H5000V500H-1700Z" fill="url(#deep)" class="body"/><path class="surface" d="M-1700 250H5000"/><g class="ripples">${ripples(250)}</g>
  <g class="truss">${truss(990, 26)}${truss(1040, 26)}</g><path class="cabin" d="M972 14H1084V58H972Z"/><text x="1028" y="42" text-anchor="middle">check.sh</text><circle class="lamp" cx="1028" cy="76" r="7"/>`;
}

// The drawing the eight agents mark up. `see` is what the camera must show: x, y, width and height in ship units.
const AGENTS = [
  { name: "Code explorer", job: "Maps the code before anyone changes it.", see: [225, 62, 730, 240], mark: `<path class="wash" d="M262 170H914V286H262Z"/><path d="M262 170H914V286H262ZM360 170V286M457 170V286M555 170V286M653 170V286M751 170V286M849 170V286"/><path class="route" d="M280 270H345V200H440V262H540V190H640V270H735V206H830V252H900"/>` },
  { name: "Code architect", job: "Designs the change to fit what’s there.", see: [-20, -62, 1450, 425], mark: `<path d="M18 334H1382M18 322V346M1382 322V346M1402 146V300M1392 146H1412M1392 300H1412M934 352V322M184 352V322M18 -34H1382" /><path class="dash" d="M18 -34V160M1382 -34V140"/>` },
  { name: "Verifier", job: "Runs your real checks and shows the output.", see: [440, 112, 620, 200], mark: `<path d="M470 236H1050"/>${[520, 660, 800, 940].map((x) => tick(x, 236, 15)).join("")}` },
  { name: "Code simplifier", job: "Removes what the change doesn’t need.", see: [500, 14, 244, 160], mark: `<path class="dash" d="M527 ${top(8)}h58v11.400h-58zM593 ${top(8)}h58v11.400h-58zM658 ${top(8)}h58v11.400h-58z"/><path d="M556 56V32m-6 7l6-7 6 7M622 56V32m-6 7l6-7 6 7M687 56V32m-6 7l6-7 6 7"/>` },
  { name: "Test analyzer", job: "Asks whether the tests prove anything.", see: [500, 100, 446, 210], mark: `${[560, 625, 690, 755, 820, 885].map((x) => `<path d="M${x} 176V212m-6-8l6 8 6-8"/>`).join("")}<path d="M540 222Q722 268 905 222"/><path class="dash" d="M540 222H905"/>` },
  { name: "Silent failure hunter", job: "Finds errors that were quietly swallowed.", see: [150, 176, 190, 124], mark: `<path class="wash" d="M192 206H296V286H192Z"/><path d="M192 206H296V286H192Z"/><g class="ping"><circle cx="252" cy="262" r="6"/><circle cx="252" cy="262" r="15"/><circle cx="252" cy="262" r="26"/></g>` },
  { name: "Security reviewer", job: "Looks for ways in, and for exposed secrets.", see: [890, 92, 150, 96], mark: `<path d="M952 142H976V168H952Z"/><path class="wash" d="M952 142H976V168H952Z"/><path d="M957 153h14v10h-14zM960 153v-3a4 4 0 0 1 8 0v3"/><path class="dash" d="M926 134H1002V174H926Z"/>` },
  { name: "Frontend reviewer", job: "Checks what people see and touch.", see: [890, -34, 220, 116], mark: `<path class="wash" d="M922 14H1008V31H922Z"/><path d="M922 14H1008V31H922Z"/><path class="dash" d="M1008 18L1120 0M1008 27L1120 60"/>` },
];
const survey = () => `<g class="drawing ink">${lines}</g>${AGENTS.map((a) => `<g class="mark">${a.mark}</g>`).join("")}`;

// Spec in, ship built, proof out.
const mini = (id) => `<g transform="scale(.19)"><use href="#${id}"/></g>`;
function factory() {
  const sheet = (x, y, cls) => `<g class="sheet ${cls}" transform="translate(${x} ${y})"><path class="page" d="M0 0H86L112 26V150H0Z"/><path d="M86 0V26H112"/>${[52, 80, 108].map((v) => `<path class="faint" d="M40 ${v}H94"/><rect x="16" y="${v - 7}" width="14" height="14" rx="2"/><path class="yes" d="M19 ${v}l4 4 7-9"/>`).join("")}<path class="faint" d="M16 26H64"/></g>`;
  return `<path class="rail" d="M270 232H466M734 232H930"/><path class="rail live" pathLength="1" d="M270 232H466"/><path class="rail live" pathLength="1" d="M734 232H930"/>
  ${sheet(144, 82, "spec")}
  <g transform="translate(467 175)"><g class="drawing ink">${mini("ship-lines")}</g><clipPath id="grown"><rect id="grown-cut" x="0" y="-20" width="0" height="90"/></clipPath><g clip-path="url(#grown)">${mini("ship")}</g></g>
  <path class="frame" d="M450 232V74H750V232M450 96H750M450 74L472 96 494 74 516 96 538 74 560 96 582 74 604 96 626 74 648 96 670 74 692 96 714 74 736 96 750 82M440 232H760"/><g class="hoist"><path class="frame" d="M0 96V150M-8 150H8"/><path class="trolley" d="M-9 90H9V100H-9Z"/></g>
  ${sheet(944, 82, "proof")}`;
}

const farewell = () => `<g id="leaving"><g transform="translate(-700 -236)"><use href="#ship"/></g><g transform="translate(-700 -236)" class="body-mirror">${mirrored}</g></g><path class="surface" d="M-400 170H2400"/><g class="ripples">${ripples(170)}</g>`;

export { defs, yard, lock, survey, factory, farewell, AGENTS, LENSES };
