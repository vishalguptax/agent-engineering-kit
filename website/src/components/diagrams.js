// Runs a light along each flowchart, says what happens, and explains a box when it's selected. A chart loops while it's
// on screen. For people who asked for less motion it waits for Play, and the light jumps from box to box.
const still = matchMedia("(prefers-reduced-motion: reduce)");
const SPEED = 300; // drawing units a second
const TRAIL = 90;
const MARKS = { yes: "M-4.5 0.5L-1.5 3.5L4.5 -3.5", no: "M-3.5 -3.5L3.5 3.5M3.5 -3.5L-3.5 3.5" };

for (const chart of document.querySelectorAll(".chart")) {
  const $ = (selector) => chart.querySelector(selector);
  const runs = JSON.parse(chart.dataset.runs);
  const arrows = new Map([...chart.querySelectorAll(".arrow")].map((arrow) => [arrow.dataset.arrow, arrow]));
  const nodes = new Map([...chart.querySelectorAll(".node")].map((node) => [node.dataset.box, node]));
  const [spark, trail, badge, scroller, bar, about, top] = [".spark", ".trail", ".badge", ".chart-scroll", ".chart-bar", ".chart-about", ".chart-top"].map($);
  const button = bar.querySelector("button");
  const caption = bar.querySelector("p");
  let run = 0;
  let step = 0;
  let spent = 0; // milliseconds of this step so far
  let last = 0;
  let frame = 0;
  let wantsPlay = !still.matches;
  let isPicked = false; // a run the visitor picked repeats; otherwise the runs take turns
  let isVisible = false;

  const clear = () => {
    for (const el of chart.querySelectorAll(".on, .past, .yes, .no")) el.classList.remove("on", "past", "yes", "no");
    badge.classList.remove("shown");
  };
  const enter = () => {
    const { arrow, says } = runs[run].steps[step];
    const line = arrows.get(arrow);
    for (const el of chart.querySelectorAll(".arrow.on, .node.on")) {
      el.classList.remove("on");
      el.classList.add("past");
    }
    line.classList.remove("past");
    line.classList.add("on");
    nodes.get(line.dataset.from)?.classList.add("past");
    trail.setAttribute("d", line.getAttribute("d"));
    trail.classList.toggle("back", line.classList.contains("back"));
    spark.classList.toggle("back", line.classList.contains("back"));
    badge.classList.remove("shown");
    if (says) caption.textContent = says;
  };
  const arrive = ({ answer }, line) => {
    const node = nodes.get(line.dataset.to);
    if (!node || node.classList.contains("on")) return;
    node.classList.remove("past", "yes", "no");
    node.classList.add("on");
    if (!answer) return;
    node.classList.add(answer);
    badge.setAttribute("class", `badge ${answer} shown`);
    badge.setAttribute("transform", `translate(${node.dataset.badge})`);
    badge.querySelector("path").setAttribute("d", MARKS[answer]);
  };
  const select = (next) => {
    run = next;
    step = 0;
    spent = 0;
    clear();
    [...top.children].forEach((tab, i) => tab.setAttribute("aria-pressed", i === run));
    enter();
  };
  const tick = (now) => {
    spent += Math.min(100, now - last);
    last = now;
    const { steps } = runs[run];
    const now_ = steps[step];
    const line = arrows.get(now_.arrow);
    const length = line.getTotalLength();
    const travel = still.matches ? 1 : Math.max(420, (length / SPEED) * 1000);
    const part = Math.min(1, spent / travel);
    const distance = (part < 0.5 ? 2 * part * part : 1 - (2 - 2 * part) ** 2 / 2) * length;
    const { x, y } = line.getPointAtLength(distance);
    spark.setAttribute("transform", `translate(${x} ${y})`);
    trail.setAttribute("stroke-dasharray", `${TRAIL} ${length + TRAIL}`);
    trail.setAttribute("stroke-dashoffset", TRAIL - distance);
    if (scroller.scrollWidth > scroller.clientWidth) scroller.scrollLeft += ((x / 720) * scroller.scrollWidth - scroller.clientWidth / 2 - scroller.scrollLeft) * 0.12;
    if (part === 1) arrive(now_, line);
    const isLast = step === steps.length - 1;
    // Time to read the caption, and a longer rest at the end of a run.
    if (spent >= Math.max(travel + 380, now_.says.length * 40) + (isLast ? 1600 : 0)) {
      spent = 0;
      step += 1;
      if (isLast) select(isPicked ? run : (run + 1) % runs.length);
      else enter();
    }
    frame = requestAnimationFrame(tick);
  };
  const update = () => {
    const shouldRun = wantsPlay && isVisible;
    button.textContent = wantsPlay ? "Pause" : "Play";
    chart.classList.toggle("running", wantsPlay);
    if (shouldRun && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    } else if (!shouldRun && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };

  runs.forEach(({ label }, i) => {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.textContent = label;
    tab.addEventListener("click", () => {
      isPicked = true;
      wantsPlay = true;
      select(i);
      update();
    });
    top.append(tab);
  });
  button.addEventListener("click", () => {
    wantsPlay = !wantsPlay;
    update();
  });

  const explain = (node) => {
    for (const other of nodes.values()) other.classList.toggle("picked", other === node);
    const name = document.createElement("strong");
    name.textContent = `${node.getAttribute("aria-label")}: `;
    about.replaceChildren(name, node.dataset.about);
    if (node.dataset.source) {
      const link = document.createElement("a");
      link.href = node.dataset.source;
      link.textContent = "See the source";
      about.append(" ", link);
    }
  };
  for (const [id, node] of nodes) {
    const near = (isNear) => {
      for (const arrow of arrows.values()) if (arrow.dataset.from === id || arrow.dataset.to === id) arrow.classList.toggle("near", isNear);
    };
    node.addEventListener("pointerenter", () => near(true));
    node.addEventListener("pointerleave", () => near(false));
    node.addEventListener("click", () => explain(node));
    node.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      explain(node);
    });
  }
  about.textContent = "Select a box to see what it does.";
  for (const part of [top, bar, about]) part.hidden = false;
  select(0);
  update();
  chart.classList.add("ready");
  new IntersectionObserver(([{ isIntersecting }]) => {
    isVisible = isIntersecting;
    if (isIntersecting) chart.classList.add("seen");
    update();
  }, { threshold: 0.25 }).observe(chart);
}
