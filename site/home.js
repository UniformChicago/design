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
    provenance: "Illustrative terminal session · existing kit example · UI walkthrough simulated",
  },
  {
    title: "Ownership calculator",
    brief:
      "Build a homeownership calculator that shows the monthly cost, assumptions and breakdown. Keep the numbers readable and explain what changes when the inputs change.",
    pattern: "calculator",
    provenance: "Illustrative terminal session · existing kit example · UI walkthrough simulated",
  },
  {
    title: "Broker dashboard",
    brief:
      "Build a broker’s daily dashboard. Put urgent work first, then show the deal pipeline and recent activity so the next action is easy to find.",
    pattern: "status-dashboard",
    provenance: "Illustrative terminal session · existing kit example · UI walkthrough simulated",
  },
  {
    title: "Property search",
    brief:
      "Build a property search with a map and matching listing cards. Show price and status, allow filtering and keep the selected home connected to the map.",
    pattern: "map-list",
    provenance: "Illustrative terminal session · existing kit example · UI walkthrough simulated",
  },
].map((session) => ({ ...session, url: session.url || `playground/previews/${session.pattern}.html` }));

const root = document.querySelector('[data-h-demo="run"]');
const prompt = root.querySelector(".h-bubble p");
const terminal = root.querySelector(".h-term");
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
function resetTerminal() {
  terminal.replaceChildren();
  line("");
}
async function command(text, signal) {
  pane(0);
  const lastCmd = terminal.lastElementChild?.querySelector(".h-term__cmd");
  const target = lastCmd && lastCmd.textContent === "" ? lastCmd : line("");
  await type(target, text, signal, 30);
  await wait(1400, signal);
}
async function loadPreview(session, signal) {
  preview.replaceChildren();
  const frame = document.createElement("iframe");
  frame.className = "h-run__frame";
  frame.title = `${session.title} · scripted UI walkthrough`;
  // A passive replay nobody can use: inert keeps its contents out of keyboard focus and the accessibility
  // tree (a negative tabindex on the frame still lets people reach what is inside it).
  frame.inert = true;
  const loaded = new Promise((resolve) => frame.addEventListener("load", resolve, { once: true }));
  frame.src = session.url;
  preview.append(frame);
  // A slow preview must not freeze the passive sequence.
  const ready = await Promise.race([loaded.then(() => true), wait(8000, signal).then(() => false)]);
  if (!ready) {
    frame.remove();
    throw new Error("Preview did not finish loading");
  }
  if (signal.aborted) throw abort();
  const doc = frame.contentDocument;
  if (
    (session.url.startsWith("runs/") || session.pattern === "map-list") &&
    doc?.head &&
    !doc.getElementById("h-preview-presentation")
  ) {
    doc.documentElement.dataset.hPreview = session.pattern === "map-list" ? "map-list" : "agent";
    const sheet = doc.createElement("link");
    sheet.id = "h-preview-presentation";
    sheet.rel = "stylesheet";
    sheet.href = new URL("home-preview.css", location.href).href;
    doc.head.append(sheet);
  }
  if (doc?.fonts?.ready) await Promise.race([doc.fonts.ready, wait(4000, signal)]);
  await wait(120, signal);
  return frame;
}
function scrollTarget(frame) {
  const doc = frame.contentDocument;
  if (!doc) return null;
  const mapList = doc.querySelector(".u-map__list");
  if (mapList && mapList.scrollHeight > mapList.clientHeight) return mapList;
  const candidates = [...doc.querySelectorAll("*")].filter((el) => {
    const overflow = frame.contentWindow?.getComputedStyle(el).overflowY;
    return /(auto|scroll)/.test(overflow) && el.clientHeight > 40 && el.scrollHeight > el.clientHeight + 40;
  });
  if (doc.scrollingElement) candidates.unshift(doc.scrollingElement);
  for (const target of candidates) {
    const prior = target.scrollTop;
    target.scrollTop = prior > 0 ? prior - 1 : 1;
    const scrolls = target.scrollTop !== prior;
    target.scrollTop = prior;
    if (scrolls) return target;
  }
  return doc.scrollingElement;
}
async function scrollTo(target, top, signal) {
  if (!target) return;
  const destination = () => (typeof top === "function" ? top() : top);
  const start = target.scrollTop;
  const startTime = performance.now();
  while (performance.now() - startTime < 1800) {
    const t = Math.min(1, (performance.now() - startTime) / 1800);
    target.scrollTop = start + (destination() - start) * (t * t * (3 - 2 * t));
    await wait(16, signal);
  }
  target.scrollTop = destination();
}
async function walkthrough(session, signal) {
  root.dataset.hState = "playing";
  root.dataset.hSession = String(currentSession);
  windowPane.dataset.hPattern = session.pattern;
  pane(0);
  step(0);
  summary(session, "Waiting");
  if (!terminal.children.length) resetTerminal();
  prompt.style.removeProperty("--h-brief-height");
  prompt.textContent = session.brief;
  prompt.style.setProperty("--h-brief-height", `${prompt.offsetHeight}px`);
  await type(prompt, session.brief, signal, 18);
  await wait(1800, signal);

  step(1);
  await command(`npx design init --existing`, signal);
  line("10 files: design.css, tokens.css, shell.css and fonts", false);
  await wait(1400, signal);

  step(2);
  await command(`npx design add ${session.pattern}`, signal);
  line("Markup and dependencies from the kit catalog", false);
  await wait(1200, signal);
  await command(`npx design lint`, signal);
  line("Focused design checks passed (1 file)", false);
  await wait(1000, signal);
  await command(`npx design doctor .`, signal);
  line("0 errors, 0 warnings, 0 notes", false);
  await wait(1400, signal);

  step(3);
  summary(session, "Inspecting");
  line(
    session.pattern === "map-list"
      ? "Simulated UI review: inspect listings and map coordinates"
      : "Simulated UI review: inspect the component down and back up",
    false,
  );
  let frame;
  try {
    frame = await loadPreview(session, signal);
  } catch (error) {
    if (signal.aborted) throw error;
    line("Preview unavailable; moving to the next example", false);
    summary(session, "Preview unavailable");
    await wait(2500, signal);
    await command("clear", signal);
    resetTerminal();
    return;
  }
  pane(2);
  root.dataset.hState = "checking";
  await wait(2500, signal);

  if (session.pattern === "map-list") {
    const doc = frame.contentDocument;
    doc.querySelector(".u-map__layout")?.scrollIntoView({ block: "start", behavior: "instant" });
    const cards = [...(doc?.querySelectorAll("[data-u-select]") ?? [])].slice(0, 2);
    for (const card of cards) {
      card.addEventListener("click", (event) => event.preventDefault(), { once: true });
      card.dispatchEvent(
        new frame.contentWindow.MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }),
      );
      // Let the sheet finish its opening placement, then use its real expand control in a narrow frame.
      await wait(180, signal);
      const handle = doc.querySelector(".u-map__sheet > .u-sheet__handle");
      if (
        handle &&
        frame.contentWindow.getComputedStyle(handle).display !== "none" &&
        handle.getAttribute("aria-expanded") !== "true"
      )
        handle.click();
      await wait(1400, signal);
      const photo = doc.querySelector("[data-u-selection-photos] a");
      photo?.click();
      await wait(1400, signal);
      doc.querySelector(".u-viewer[open] .u-viewer__close")?.click();
      const details = doc.querySelector(".u-map__detail");
      details?.scrollTo({ top: details.scrollHeight, behavior: "instant" });
      await wait(1400, signal);
      doc.querySelector("[data-u-map-dismiss], [data-u-sheet-close], [data-u-map-back]")?.click();
      await wait(1500, signal);
    }
    const target = scrollTarget(frame);
    if (target) {
      await scrollTo(target, () => target.scrollHeight - target.clientHeight, signal);
      await wait(1800, signal);
      await scrollTo(target, 0, signal);
      await wait(1800, signal);
    }
  } else {
    const target = scrollTarget(frame);
    await scrollTo(target, () => (target ? target.scrollHeight - target.clientHeight : 0), signal);
    await wait(2400, signal);
    await scrollTo(target, 0, signal);
    await wait(2400, signal);
  }

  step(3, true);
  summary(session, "Walkthrough complete");
  root.dataset.hState = "done";
  await wait(4000, signal);

  // Clear terminal before preview retracts so reset is visible and clean
  await command("clear", signal);
  resetTerminal();
  await wait(400, signal);
  pane(0);
  await wait(500, signal);
  preview.replaceChildren();
  await wait(400, signal);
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
