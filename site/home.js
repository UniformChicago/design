import { mountAtmosphere } from "./dist/waves.js";

// These are scripted walkthroughs, not executions or claims of automated browser test results.
export const SESSIONS = [
  {
    title: "Document intake",
    brief:
      "Build the page where a homebuyer uploads the documents their agent needs before making an offer: a pre-approval letter, proof of funds and a photo ID. Show which documents are still missing, let them upload each one, and let them submit once everything is in. It must work well on a phone.",
    pattern: "file",
    url: "runs/document-upload/",
    provenance: "Based on the recorded intake run · 30 October 2026 · UI walkthrough simulated",
  },
  {
    title: "Document workspace",
    brief:
      "Build an agent’s document workspace. Let them search the document list, filter by status and see which items need attention without losing their place.",
    pattern: "searchable-collection",
    url: "workflows/previews/workspace.html",
    provenance: "Illustrative terminal session · existing kit example · UI walkthrough simulated",
  },
  {
    title: "Ownership calculator",
    brief:
      "Build a homeownership calculator that shows the monthly cost, assumptions and breakdown. Keep the numbers readable and explain what changes when the inputs change.",
    pattern: "calculator",
    url: "workflows/previews/calculator.html",
    provenance: "Illustrative terminal session · existing kit example · UI walkthrough simulated",
  },
  {
    title: "Broker dashboard",
    brief:
      "Build a broker’s daily dashboard. Put urgent work first, then show the deal pipeline and recent activity so the next action is easy to find.",
    pattern: "status-dashboard",
    url: "workflows/previews/dashboard.html",
    provenance: "Illustrative terminal session · existing kit example · UI walkthrough simulated",
  },
  {
    title: "Property search",
    brief:
      "Build a property search with a map and matching listing cards. Show price and status, allow filtering and keep the selected home connected to the map.",
    pattern: "map-list",
    url: "workflows/previews/map.html",
    provenance: "Illustrative terminal session · existing kit example · UI walkthrough simulated",
  },
];

const root = document.querySelector('[data-h-demo="run"]');
const prompt = root.querySelector(".h-bubble p");
const terminal = root.querySelector(".h-term");
const code = root.querySelector(".h-code code");
const windowPane = root.querySelector(".h-window");
const preview = root.querySelector(".h-run__view");
const steps = [...root.querySelectorAll(".h-run__steps li")];
const metrics = root.querySelector(".h-stats");
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
let currentSession = 0;
let visible = false;
let running;
let generation = 0;

const abort = () => new DOMException("Walkthrough stopped", "AbortError");
function wait(ms, signal) {
  if (signal.aborted) return Promise.reject(abort());
  return new Promise((resolve, reject) => {
    const canceled = () => {
      clearTimeout(timer);
      reject(abort());
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", canceled);
      resolve();
    }, ms);
    signal.addEventListener("abort", canceled, { once: true });
  });
}
function pane(index) {
  windowPane.dataset.hPane = String(index);
}
function step(index, complete = false) {
  for (const [i, item] of steps.entries()) {
    if (i < index || complete) item.setAttribute("data-u-complete", "true");
    else item.removeAttribute("data-u-complete");
    if (i === index && !complete) item.setAttribute("aria-current", "step");
    else item.removeAttribute("aria-current");
  }
}
function summary(session, state) {
  metrics.replaceChildren();
  for (const [label, value] of [
    ["Session", `${currentSession + 1} / ${SESSIONS.length}`],
    ["UI walkthrough", state],
  ]) {
    const item = document.createElement("li");
    const name = document.createElement("span");
    name.textContent = label;
    const result = document.createElement("strong");
    result.textContent = value;
    item.append(name, result);
    metrics.append(item);
  }
}
function line(text, command = true) {
  const item = document.createElement("li");
  const content = document.createElement("span");
  content.className = command ? "h-term__cmd" : "h-term__note";
  content.textContent = text;
  item.append(content);
  terminal.append(item);
  terminal.scrollTop = terminal.scrollHeight;
  return content;
}
async function type(target, text, signal, ms = 22) {
  target.textContent = "";
  for (let i = 0; i < text.length; i += 2) {
    await wait(ms, signal);
    target.textContent = text.slice(0, i + 2);
  }
}
async function command(text, signal) {
  pane(0);
  await type(line(""), text, signal, 30);
  await wait(1400, signal);
}
async function loadPreview(session, signal) {
  preview.replaceChildren();
  const frame = document.createElement("iframe");
  frame.className = "h-run__frame";
  frame.title = `${session.title} · scripted UI walkthrough`;
  frame.tabIndex = -1;
  const loaded = new Promise((resolve) => frame.addEventListener("load", resolve, { once: true }));
  frame.src = session.url;
  preview.append(frame);
  // A slow preview must not freeze the passive sequence.
  await Promise.race([loaded, wait(8000, signal)]);
  if (signal.aborted) throw abort();
  const doc = frame.contentDocument;
  if (session.url.startsWith("runs/") && doc?.head && !doc.getElementById("h-preview-presentation")) {
    doc.documentElement.dataset.hPreview = "agent";
    const sheet = doc.createElement("link");
    sheet.id = "h-preview-presentation";
    sheet.rel = "stylesheet";
    sheet.href = new URL("home-preview.css", location.href).href;
    doc.head.append(sheet);
  }
  return frame;
}
function scrollTarget(frame) {
  const doc = frame.contentDocument;
  if (!doc) return null;
  const candidates = [
    doc.scrollingElement,
    ...doc.querySelectorAll("main, [data-u-map-results], .u-map__results, .u-workspace"),
  ];
  return (
    candidates.filter(Boolean).find((el) => el.clientHeight > 40 && el.scrollHeight > el.clientHeight + 40) ??
    doc.scrollingElement
  );
}
async function scrollTo(target, top, signal) {
  if (!target) return;
  const start = target.scrollTop;
  const startTime = performance.now();
  while (performance.now() - startTime < 1800) {
    const t = Math.min(1, (performance.now() - startTime) / 1800);
    target.scrollTop = start + (top - start) * (t * t * (3 - 2 * t));
    await wait(16, signal);
  }
  target.scrollTop = top;
}
async function walkthrough(session, signal) {
  root.dataset.hState = "playing";
  root.dataset.hSession = String(currentSession);
  terminal.replaceChildren();
  preview.replaceChildren();
  code.textContent = "";
  pane(0);
  step(0);
  summary(session, "Waiting");
  line(session.provenance, false);
  prompt.style.removeProperty("--h-brief-height");
  prompt.textContent = session.brief;
  prompt.style.setProperty("--h-brief-height", `${prompt.offsetHeight}px`);
  await type(prompt, session.brief, signal, 18);
  await wait(2200, signal);
  await command(`npx design init --existing`, signal);
  step(1);
  await command(`npx design add ${session.pattern}`, signal);
  line("Markup and dependencies from the kit catalog", false);
  await wait(1800, signal);
  step(2);
  pane(1);
  // Show real source from the displayed artifact, not invented application code.
  let source = "";
  try {
    const response = await fetch(session.url, { signal });
    if (!response.ok) throw new Error("Preview source unavailable");
    const html = await response.text();
    source = html.slice(Math.max(0, html.indexOf("<main"))).slice(0, 6500);
  } catch (error) {
    if (signal.aborted) throw error;
    source = "<!-- Source preview unavailable. The sequence will continue to the UI. -->";
  }
  const lines = source.split("\n");
  for (let i = 0; i < lines.length; i += 3) {
    code.textContent = lines
      .slice(0, i + 3)
      .slice(-32)
      .join("\n");
    await wait(120, signal);
  }
  await wait(1800, signal);
  step(3);
  pane(0);
  line("Simulated UI review: inspect the component down and back up", false);
  summary(session, "Inspecting");
  const frame = await loadPreview(session, signal);
  pane(2);
  root.dataset.hState = "checking";
  await wait(3000, signal);
  const target = scrollTarget(frame);
  await scrollTo(target, target ? target.scrollHeight - target.clientHeight : 0, signal);
  await wait(2600, signal);
  await scrollTo(target, 0, signal);
  await wait(3200, signal);
  step(3, true);
  summary(session, "Walkthrough complete");
  root.dataset.hState = "done";
  await wait(5000, signal);
  await command("clear", signal);
  terminal.replaceChildren();
  await wait(1000, signal);
}
async function start() {
  running?.abort();
  running = undefined;
  const ownGeneration = ++generation;
  if (!visible || document.hidden) return;
  const controller = new AbortController();
  running = controller;
  if (reduce.matches) {
    const session = SESSIONS[0];
    currentSession = 0;
    prompt.textContent = session.brief;
    step(3, true);
    summary(session, "Still preview");
    root.dataset.hState = "done";
    pane(2);
    try {
      await loadPreview(session, controller.signal);
    } catch {
      /* Superseded still preview. */
    }
    return;
  }
  try {
    while (!controller.signal.aborted) {
      await walkthrough(SESSIONS[currentSession], controller.signal);
      currentSession = (currentSession + 1) % SESSIONS.length;
    }
  } catch (error) {
    if (error.name !== "AbortError") console.error("Home walkthrough unavailable", error);
  } finally {
    if (generation === ownGeneration) running = undefined;
  }
}
new IntersectionObserver(([entry]) => {
  if (visible === entry.isIntersecting) return;
  visible = entry.isIntersecting;
  start();
}).observe(root);
addEventListener("visibilitychange", start);
reduce.addEventListener("change", start);
const atmosphere = document.getElementById("atmosphere");
if (atmosphere) mountAtmosphere(atmosphere);
