// The visual lints, as one function that runs inside the page. Playwright serializes it, so it must stay
// self-contained: no imports, no references to module scope. It runs every enabled check over one rendered
// page in a single evaluate and returns [{ check, selector, value }], where `value` is the measured number or
// string that failed. See tests/visual/visual-lints.spec.mjs for how it is driven and docs/visual-gate.md.
export async function inPage({ enabled, width }) {
  const on = (id) => enabled.includes(id);
  const out = [];
  const seen = new Set();
  const CAP = 25;
  const counts = {};
  const vw = document.documentElement.clientWidth;

  const name = (el) => {
    const own = (e) => {
      const cls = typeof e.className === "string" ? e.className.trim().split(/\s+/).filter(Boolean) : [];
      return (
        e.tagName.toLowerCase() +
        (e.id ? "#" + e.id : "") +
        cls
          .slice(0, 3)
          .map((c) => "." + c)
          .join("")
      );
    };
    let s = own(el);
    if (!el.id && !(typeof el.className === "string" && el.className.trim()) && el.parentElement)
      s = own(el.parentElement) + " > " + s;
    return s;
  };
  const add = (check, el, value) => {
    const selector = typeof el === "string" ? el : name(el);
    const key = check + "|" + selector + "|" + value;
    if (seen.has(key)) return;
    seen.add(key);
    counts[check] = (counts[check] || 0) + 1;
    if (counts[check] <= CAP) out.push({ check, selector, value: String(value) });
  };
  const r1 = (n) => Math.round(n * 10) / 10;
  const visible = (el) => {
    if (el.checkVisibility && !el.checkVisibility({ visibilityProperty: true })) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const alpha = (css) => {
    if (css === "transparent") return 0;
    let m = css.match(/\/\s*([\d.]+)(%?)\s*\)$/);
    if (m) return Number(m[1]) / (m[2] ? 100 : 1);
    m = css.match(/^rgba\(([^)]*)\)$/);
    if (m) {
      const p = m[1].split(/[\s,/]+/).filter(Boolean);
      return p.length > 3 ? Number(p[3]) : 1;
    }
    return 1;
  };

  // ---- Settle: lazy images load, fonts are ready, the page has painted.
  const eager = on("media") ? [...document.images] : [];
  for (const img of eager) img.loading = "eager";
  await Promise.race([
    Promise.all(
      eager
        .filter((img) => !img.complete)
        .map(
          (img) =>
            new Promise((done) => {
              img.addEventListener("load", done, { once: true });
              img.addEventListener("error", done, { once: true });
            }),
        ),
    ),
    new Promise((done) => setTimeout(done, 5000)),
  ]);
  if (document.fonts?.ready) await document.fonts.ready;
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));

  // ---- 1. opaque: every sticky or fixed surface has a background with alpha 1.
  // ---- (single pass over the elements, reused by other checks that need computed style)
  if (on("opaque")) {
    for (const el of document.querySelectorAll("body *")) {
      const cs = getComputedStyle(el);
      if (cs.position !== "sticky" && cs.position !== "fixed") continue;
      if (cs.pointerEvents === "none" || !visible(el)) continue;
      if (el.closest("dialog:not([open]), [hidden], .u-backdrop") || el.matches(".u-backdrop")) continue;
      // The wide-screen sheet dialog is the full-viewport scrim around its drawer (translucent by design);
      // the drawer inside it is still checked.
      if (el.matches("dialog.u-sheet__dialog")) continue;
      // Sheets may be translucent at peek, but their title bars must still hide scrolling media.
      if (el.closest(".u-sheet") && !el.matches(".u-overlay__header")) continue;
      if (!el.textContent.trim() && !el.querySelector("img, svg, input, button, a, canvas")) continue;
      // The kit's frosted material is translucent on purpose: it blurs what passes beneath, and the color engine
      // solves its tint for contrast. Any other translucent fixed or sticky surface lets content show through.
      const blur = `${cs.backdropFilter} ${cs.webkitBackdropFilter ?? ""}`;
      if (/blur\(\s*[1-9]/.test(blur)) continue;
      const a = alpha(cs.backgroundColor);
      const o = Number(cs.opacity);
      if (a < 1) add("opaque", el, `background ${cs.backgroundColor} alpha ${r1(a)}`);
      else if (o < 1) add("opaque", el, `opacity ${o}`);
    }
  }

  // ---- 2. media: images load and fill their frame; icons draw a shape.
  if (on("media")) {
    // A loaded test server can drop a request: fetch each apparently broken image once more before judging it,
    // so a broken image means the file is really missing or unreadable, not that the run was busy.
    const retried = new Set();
    for (const img of document.images) {
      if (!img.complete || img.naturalWidth !== 0) continue;
      const src = img.currentSrc || img.getAttribute("src");
      if (!src) continue;
      const again = new Image();
      again.src = src;
      if (
        await again.decode().then(
          () => true,
          () => false,
        )
      )
        retried.add(img);
    }
    for (const img of document.images) {
      const src = img.currentSrc || img.getAttribute("src");
      if (!src) continue;
      if (retried.has(img)) continue;
      if (!img.complete) {
        add("media", img, `still loading after 5s ${src.slice(-40)}`);
        continue;
      }
      if (img.naturalWidth === 0) {
        add("media", img, `broken: naturalWidth 0 (${src.slice(-40)})`);
        continue;
      }
      if (!visible(img)) continue;
      const r = img.getBoundingClientRect();
      if (r.width < 120 || r.height < 60) continue;
      const frame =
        img.parentElement?.tagName === "PICTURE" ? img.parentElement.parentElement : img.parentElement;
      if (!frame) continue;
      const fcs = getComputedStyle(frame);
      const framed =
        fcs.aspectRatio !== "auto" ||
        /hidden|clip/.test(fcs.overflowX + fcs.overflowY) ||
        getComputedStyle(img).position === "absolute";
      if (!framed) continue;
      const fr = frame.getBoundingClientRect();
      const px = (v) => parseFloat(v) || 0;
      const box = {
        w:
          fr.width -
          px(fcs.paddingLeft) -
          px(fcs.paddingRight) -
          px(fcs.borderLeftWidth) -
          px(fcs.borderRightWidth),
        h:
          fr.height -
          px(fcs.paddingTop) -
          px(fcs.paddingBottom) -
          px(fcs.borderTopWidth) -
          px(fcs.borderBottomWidth),
      };
      if (Math.abs(r.width - box.w) > 1 || Math.abs(r.height - box.h) > 1)
        add("media", img, `image ${r1(r.width)}x${r1(r.height)} vs frame ${r1(box.w)}x${r1(box.h)}`);
      const fit = getComputedStyle(img).objectFit;
      const natural = img.naturalWidth / img.naturalHeight;
      const shown = r.width / r.height;
      if (fit !== "cover" && Math.abs(natural / shown - 1) > 0.02)
        add(
          "media",
          img,
          `object-fit ${fit}, natural ratio ${r1(natural * 100) / 100} vs box ${r1(shown * 100) / 100}`,
        );
    }
  }
  if (on("icons")) {
    const bad = () => {
      const found = [];
      for (const use of document.querySelectorAll("svg use")) {
        const svg = use.ownerSVGElement;
        if (!svg || (svg.checkVisibility && !svg.checkVisibility({ visibilityProperty: true }))) continue;
        const href = use.getAttribute("href") || use.getAttribute("xlink:href") || "";
        const sr = svg.getBoundingClientRect();
        if (sr.width === 0 || sr.height === 0) {
          found.push([svg, `svg box ${r1(sr.width)}x${r1(sr.height)} (${href.slice(-30)})`]);
          continue;
        }
        if (href.startsWith("#") && !document.getElementById(href.slice(1))) {
          found.push([svg, `use target ${href} not found`]);
          continue;
        }
        let bb;
        try {
          bb = use.getBBox();
        } catch {
          bb = { width: 0, height: 0 };
        }
        if (bb.width === 0 && bb.height === 0) found.push([svg, `empty shape for ${href.slice(-40)}`]);
      }
      return found;
    };
    let found = bad();
    // An external sprite arrives after the page's load event; give it a moment before judging.
    for (let i = 0; i < 4 && found.length; i++) {
      await new Promise((done) => setTimeout(done, 300));
      found = bad();
    }
    for (const [svg, why] of found) add("icons", svg, why);
  }

  // ---- 3. grid: block edges sit on the page's column lines.
  if (on("grid")) {
    const path = location.pathname;
    let blocks = null;
    if (path === "/") blocks = ".s-layout > .s-side, .s-main > :is(header, div, section)";
    else if (path === "/docs/") blocks = "main.dp-wide > *";
    else if (document.querySelector(".s-main.dp .dp-page")) blocks = ".s-layout > .s-side, .dp-page > *";
    else if (path.startsWith("/theme/")) blocks = ".t-main > :is(h1, p, div, section), .t-layout > *";
    else if (path.startsWith("/icons/")) blocks = ".ip-main > :is(h1, p, section, div, footer)";
    else if (path.startsWith("/playground/")) blocks = "main.g-main > *";
    else if (path.startsWith("/agent/")) blocks = ".s-agent-main > *, .a-layout > *";
    if (blocks) {
      const probe = document.createElement("div");
      document.body.append(probe);
      const px = (v) => {
        probe.style.paddingInlineStart = v;
        return parseFloat(getComputedStyle(probe).paddingInlineStart);
      };
      const rail = px("var(--s-rail)");
      const gap = px("var(--s-gap)");
      const gutter = px("var(--s-gutter)");
      const frameWidth = px("var(--s-frame)");
      probe.remove();
      const left = Math.max(gutter, (vw - frameWidth) / 2 + gutter);
      const frame = { left, right: vw - left };
      const L = [frame.left, frame.left + rail + gap, frame.right - rail];
      const R = [frame.right, frame.left + rail, frame.right - rail - gap];
      if (path.startsWith("/playground/") && width <= 700) {
        L.push(0);
        R.push(vw);
      }
      const TEXT = new Set(["H1", "H2", "H3", "P", "UL", "OL", "FORM"]);
      for (const el of document.querySelectorAll(blocks)) {
        if (!visible(el) || getComputedStyle(el).visibility === "hidden") continue;
        const r = el.getBoundingClientRect();
        if (!L.some((x) => Math.abs(x - r.left) <= 1))
          add("grid", el, `left ${r1(r.left)} not in [${L.map(r1)}]`);
        if (!TEXT.has(el.tagName) && !R.some((x) => Math.abs(x - r.right) <= 1))
          add("grid", el, `right ${r1(r.right)} not in [${R.map(r1)}]`);
      }
    }
  }

  // ---- 4. identifiers: no word wraps mid-word; a break may follow a hyphen.
  if (on("identifiers")) {
    const SKIP = "script, style, noscript, textarea, svg, pre, code, kbd, samp";
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    const lines = (rects) => {
      const tops = [];
      for (const r of rects) {
        if (r.width === 0 && r.height === 0) continue;
        if (!tops.some((t) => Math.abs(t - r.top) < r.height * 0.5)) tops.push(r.top);
      }
      return tops.length;
    };
    const HYPHENS = new Set(["-", "‐", "‑", "–", "­"]);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!parent || node.data.trim().length < 3 || parent.closest(SKIP) || !visible(parent)) continue;
      range.selectNodeContents(node);
      if (lines(range.getClientRects()) < 2) continue;
      for (const m of node.data.matchAll(/\S{3,}/g)) {
        range.setStart(node, m.index);
        range.setEnd(node, m.index + m[0].length);
        if (lines(range.getClientRects()) < 2) continue;
        let prevTop = null;
        for (let k = 0; k < m[0].length; k++) {
          range.setStart(node, m.index + k);
          range.setEnd(node, m.index + k + 1);
          const rect = range.getClientRects()[0];
          if (!rect || (rect.width === 0 && rect.height === 0)) continue;
          if (prevTop !== null && Math.abs(rect.top - prevTop.top) > rect.height * 0.5) {
            const before = m[0][k - 1];
            if (!HYPHENS.has(before))
              add(
                "identifiers",
                parent,
                `"${m[0].slice(0, 40)}" breaks after "${m[0].slice(0, k).slice(-8)}"`,
              );
            break;
          }
          prevTop = rect;
        }
      }
    }
  }

  // ---- 5. duplicates: a token three times in one sentence; identical adjacent siblings.
  if (on("duplicates")) {
    const STOP = new Set(
      "the and for with that this from your you are can has have not but all any its into per via use used using when then than also".split(
        " ",
      ),
    );
    const SKIP = "script, style, noscript, textarea, svg, pre, code, kbd, samp";
    for (const el of document.body.querySelectorAll("*")) {
      if (el.closest(SKIP)) continue;
      let own = "";
      for (const n of el.childNodes) if (n.nodeType === 3) own += n.data + " ";
      own = own.replace(/\s+/g, " ").trim();
      if (own.length >= 6 && visible(el)) {
        for (const sentence of own.split(/(?<=[.!?])\s+/)) {
          // A generated repeat sits close together ("Name Name Name", "[object Object],[object Object]"):
          // three uses of one token within six tokens. File names and paths are not prose.
          const words = (
            sentence
              .toLowerCase()
              .replace(/\S+\.(?:css|m?js|json|svg|html|md)\b/g, " ")
              .match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []
          ).map((t) => (t.length < 3 || STOP.has(t) ? "" : t));
          const at = {};
          words.forEach((t, i) => t && (at[t] ||= []).push(i));
          for (const [t, idx] of Object.entries(at))
            for (let i = 2; i < idx.length; i++)
              if (idx[i] - idx[i - 2] <= 6) {
                add("duplicates", el, `"${t}" repeated 3 times in "${sentence.slice(0, 60)}"`);
                break;
              }
        }
      }
      // Identical adjacent siblings.
      const kids = [...el.children].filter(
        (c) =>
          !/^(TD|TH|OPTION|BR|SCRIPT|STYLE|INPUT|TEXTAREA|SVG|PATH)$/i.test(c.tagName) &&
          c.getAttribute("aria-hidden") !== "true",
      );
      for (let i = 1; i < kids.length; i++) {
        const a = kids[i - 1].textContent.replace(/\s+/g, " ").trim();
        const b = kids[i].textContent.replace(/\s+/g, " ").trim();
        if (a && a === b && /\p{L}{2}/u.test(a) && visible(kids[i - 1]) && visible(kids[i])) {
          const r = kids[i].getBoundingClientRect();
          if (r.width > 2 && r.height > 2)
            add("duplicates", kids[i], `adjacent siblings repeat "${a.slice(0, 50)}"`);
        }
      }
    }
  }

  // ---- 6. tags: status tags have the ledger edge and the marker; the neutral tag has the muted edge, no marker.
  if (on("tags")) {
    const STATUS_WORDS =
      /\b(soon|new|sold|pending|available|active|draft|beta|stable|deprecated|experimental|planned|archived|published|selected|verified|open|closed|rejected|approved|ok|error|failed|warning|success|live|paused)\b/i;
    for (const el of document.querySelectorAll(".u-tag")) {
      if (!visible(el)) continue;
      const cs = getComputedStyle(el);
      const kind = /\bu-tag--(ok|warn|danger|info|neutral)\b/.exec(el.className)?.[1] || "plain";
      const edgeW = parseFloat(cs.borderInlineStartWidth);
      const edge = cs.borderInlineStartColor;
      const other = cs.borderInlineEndColor;
      const before = getComputedStyle(el, "::before");
      const drawn =
        before.content !== "none" &&
        before.content !== "normal" &&
        parseFloat(before.width) > 0 &&
        before.clipPath !== "none";
      const text = el.textContent.trim().slice(0, 24);
      if (kind === "plain") {
        // A plain tag is a label with the hairline only. A tag that names a status needs the ledger edge.
        if (STATUS_WORDS.test(text))
          add("tags", el, `status tag "${text}" is plain: no ledger edge, no marker`);
        continue;
      }
      if (!(edgeW >= 2) || alpha(edge) === 0 || edge === other)
        add("tags", el, `${kind} tag "${text}" ledger edge ${edgeW}px ${edge}`);
      if (kind === "neutral" && drawn) add("tags", el, `neutral tag "${text}" draws a marker`);
      if (kind !== "neutral" && !drawn)
        add(
          "tags",
          el,
          `${kind} tag "${text}" marker missing (content ${before.content}, width ${before.width})`,
        );
    }
  }

  // ---- 7. icon-rows: the icon's vertical centre equals the title's first-line centre within 1px.
  if (on("icon-rows")) {
    const firstLine = (root) => {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (!n.data.trim()) continue;
        if (!n.parentElement || !visible(n.parentElement)) continue;
        range.selectNodeContents(n);
        const rect = [...range.getClientRects()].find((r) => r.width > 0 && r.height > 0);
        if (rect) return rect;
      }
      return null;
    };
    const isIcon = (e) =>
      e.tagName.toLowerCase() === "svg" || (e.classList.contains("u-icon") && !e.textContent.trim());
    for (const icon of document.querySelectorAll("svg, .u-icon")) {
      if (!isIcon(icon) || !visible(icon)) continue;
      const ir = icon.getBoundingClientRect();
      if (ir.width > 64 || ir.height > 64) continue;
      const parent = icon.parentElement;
      if (!parent || !/flex|grid/.test(getComputedStyle(parent).display)) continue;
      const sibs = [...parent.children].filter(
        (c) =>
          c !== icon &&
          !isIcon(c) &&
          c.textContent.trim() &&
          visible(c) &&
          c.getBoundingClientRect().width > 2 &&
          c.getBoundingClientRect().height > 2,
      );
      let line = null;
      const idx = [...parent.children].indexOf(icon);
      const next = sibs.find((c) => [...parent.children].indexOf(c) > idx);
      const target = next || sibs[0];
      if (target) line = firstLine(target);
      else {
        for (const n of parent.childNodes) {
          if (n.nodeType === 3 && n.data.trim()) {
            const range = document.createRange();
            range.selectNodeContents(n);
            line = [...range.getClientRects()].find((r) => r.width > 0 && r.height > 0) || null;
            if (line) break;
          }
        }
      }
      // Only a row counts: a title stacked below or above the icon is not beside it.
      if (!line || line.height < 8 || line.top > ir.bottom || line.bottom < ir.top) continue;
      const d = ir.top + ir.height / 2 - (line.top + line.height / 2);
      if (Math.abs(d) > 1)
        add(
          "icon-rows",
          icon,
          `icon centre ${r1(ir.top + ir.height / 2)} vs title first line ${r1(line.top + line.height / 2)} (off ${r1(d)}px)`,
        );
    }
  }

  // ---- 8. overflow and tap targets.
  if (on("overflow")) {
    const sw = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
    if (sw > vw) {
      let culprits = 0;
      for (const el of document.body.querySelectorAll("*")) {
        if (culprits >= 3) break;
        const r = el.getBoundingClientRect();
        if (r.right <= vw + 1 || r.width === 0 || !visible(el)) continue;
        let contained = false;
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          const o = getComputedStyle(p);
          if (/auto|scroll|hidden|clip/.test(o.overflowX) && p.getBoundingClientRect().right <= vw + 1) {
            contained = true;
            break;
          }
        }
        if (getComputedStyle(el).position === "fixed" || contained) continue;
        culprits++;
        add("overflow", el, `scrollWidth ${sw} > ${vw}; right edge ${r1(r.right)}`);
      }
      if (!culprits) add("overflow", "html", `scrollWidth ${sw} > ${vw}`);
    }
  }
  if (on("targets") && width <= 480) {
    const SELECTOR =
      'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="menuitem"], [role="button"], [tabindex="0"]';
    const seen2 = new Set();
    for (const el of document.querySelectorAll(SELECTOR)) {
      if (el.closest("[hidden], [inert], dialog:not([open])") || !visible(el)) continue;
      const closed = el.closest("details:not([open])");
      if (closed && !(el.tagName === "SUMMARY" && el.parentElement === closed)) continue;
      const target =
        el.matches('input[type="checkbox"], input[type="radio"]') && el.labels?.[0] ? el.labels[0] : el;
      if (seen2.has(target) || !visible(target)) continue;
      seen2.add(target);
      if (target.matches("a") && getComputedStyle(target).display === "inline") continue;
      // A focusable scroll region (code block) is not a control to tap.
      if (target.matches('[tabindex="0"]:not([role="button"], a, button, input, select, textarea, summary)'))
        continue;
      const r = target.getBoundingClientRect();
      if (r.width <= 2 || r.height <= 2) continue;
      // A control may extend its hit area past its drawing with an absolutely placed ::before or ::after
      // (negative insets), as the hotspot marker does on a touch screen: that larger box is what a finger hits.
      let [w, h] = [r.width, r.height];
      for (const pseudo of ["::before", "::after"]) {
        const ps = getComputedStyle(target, pseudo);
        if (ps.content === "none" || ps.position !== "absolute") continue;
        const inset = (side) => parseFloat(ps[side]) || 0;
        w = Math.max(w, r.width - inset("left") - inset("right"));
        h = Math.max(h, r.height - inset("top") - inset("bottom"));
      }
      if (w < 43.5 || h < 43.5) add("targets", target, `${Math.round(w)}x${Math.round(h)} under 44px`);
    }
  }

  return out;
}
