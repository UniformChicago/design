(() => {
  const mounts = new WeakMap();
  // Record fields are the adopter's own data attributes. Map them here instead of renaming markup:
  // mount(root, { fields: { kind: "type" } }) reads data-type wherever this file reads the kind.
  const FIELDS = Object.freeze({
    kind: "kind",
    area: "area",
    description: "description",
    review: "review",
    lat: "lat",
    lng: "lng",
  });
  function fieldConfig(fields = {}) {
    const config = { ...FIELDS };
    for (const [key, name] of Object.entries(fields)) {
      if (!(key in FIELDS)) throw new TypeError(`Unknown map-list field: ${key}`);
      if (typeof name !== "string" || !/^[a-z][a-z0-9-]*$/.test(name))
        throw new TypeError(`Field ${key} must name a data attribute in lower-case kebab case`);
      config[key] = name;
    }
    return config;
  }
  function mount(root, options = {}) {
    if (!root) throw new TypeError("A map-list root is required");
    if (mounts.has(root)) return mounts.get(root);
    const fields = fieldConfig(options.fields);
    const field = (card, key) => card.getAttribute(`data-${fields[key]}`);
    const located = (card) => card.hasAttribute(`data-${fields.lat}`);
    const abort = new AbortController();
    const listen = (target, name, handler) =>
      target?.addEventListener(name, handler, { signal: abort.signal });
    const filter = root.querySelector("[data-u-map-filter]");
    const cards = [...root.querySelectorAll("[data-u-record]")];
    const pins = [...root.querySelectorAll("[data-u-pin]")];
    const saved = new Set();
    const saveButton = root.querySelector("[data-u-selection-save]");
    let selected = null;
    let trigger = null;
    const summary = root.querySelector("[data-u-map-selection]");
    const sheet = root.querySelector(".u-map__sheet");
    const phone = matchMedia("(max-width: 700px)");
    let sheetReady = false;
    let settle;
    let pointerType = "";
    let noteTimer;
    function placeSheet() {
      if (!sheet || !phone.matches) return;
      details.scrollTop = sheet.offsetTop;
      sheetReady = true;
    }
    function settleSheet() {
      if (sheetReady && selected && details.scrollTop <= 1) {
        sheetReady = false;
        dismissWithMotion();
      }
    }
    // Show a result where the user acted, beside the card they used. The status line announces it.
    function feedback(origin, text, announce = text) {
      if (announce) summary.textContent = announce;
      const card = origin?.closest("[data-u-record]");
      if (!card) return;
      root.querySelectorAll(".u-map-card__note").forEach((item) => {
        item.hidden = true;
      });
      let note = card.querySelector(".u-map-card__note");
      if (!note) {
        note = card.ownerDocument.createElement("span");
        note.className = "u-map-card__note";
        note.setAttribute("aria-hidden", "true");
        card.append(note);
      }
      note.textContent = text;
      note.hidden = false;
      clearTimeout(noteTimer);
      noteTimer = setTimeout(() => {
        note.hidden = true;
      }, 3500);
    }
    function revealResult(card) {
      const pane = root.querySelector(".u-map__results");
      if (!card || !pane.getClientRects().length) return;
      const bounds = pane.getBoundingClientRect();
      const item = card.getBoundingClientRect();
      const top = bounds.top + pane.clientTop;
      const bottom = top + pane.clientHeight;
      let delta = 0;
      if (item.top < top) delta = item.top - top;
      else if (item.bottom > bottom)
        delta = item.height > pane.clientHeight ? item.top - top : item.bottom - bottom;
      if (delta)
        pane.scrollBy({
          top: delta,
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
        });
    }
    function revealDetails(keyboard = false) {
      const panel = root.querySelector(".u-map__selection");
      const mobile = matchMedia("(max-width: 700px)").matches;
      if (keyboard || mobile) panel.focus({ preventScroll: true });
    }
    function syncLocationView() {
      const card = cards.find((item) => item.dataset.uRecord === selected);
      const missing = Boolean(card && !located(card));
      const surface = root.querySelector(".u-map__surface");
      const unavailable = surface.dataset.uState && surface.dataset.uState !== "ready";
      const failed = surface.dataset.uState === "error";
      const notice = root.querySelector("[data-u-map-location-status]");
      if (notice) {
        notice.hidden = !missing || Boolean(unavailable);
        const name = notice.querySelector("[data-u-map-location-name]");
        if (name) name.textContent = card ? card.querySelector("h2").textContent : "";
      }
      const canvas = root.querySelector(".u-map__canvas");
      const obscured = Boolean(failed || (missing && notice));
      canvas.dataset.uObscured = String(obscured);
      canvas.inert = obscured;
      canvas.setAttribute("aria-hidden", String(obscured));
    }
    function select(id) {
      // Opening from nothing puts the sheet at its open snap position; switching records keeps scroll.
      const opening = id !== null && selected === null;
      selected = id;
      if (id === null) sheetReady = false;
      cards.forEach((card) => {
        const active = card.dataset.uRecord === id;
        card.dataset.uSelected = String(active);
        card.querySelector("button").setAttribute("aria-pressed", String(active));
      });
      pins.forEach((pin) => {
        if (pin.dataset.uPin === id) pin.setAttribute("aria-current", "true");
        else pin.removeAttribute("aria-current");
      });
      const card = cards.find((card) => card.dataset.uRecord === id);
      syncLocationView();
      const locationNotice = root.querySelector("[data-u-selection-location-notice]");
      if (locationNotice) locationNotice.hidden = !card || located(card);
      root.querySelector("[data-u-selection-title]").textContent = card
        ? card.querySelector("h2").textContent
        : "Property details";
      summary.textContent = card
        ? `Selected ${card.querySelector("h2").textContent}.${located(card) ? "" : " Location unknown."}`
        : "Select a marker or result to inspect it.";
      root.querySelector("[data-u-selection-facts]").hidden = !card;
      const empty = root.querySelector("[data-u-selection-empty]");
      if (empty) empty.hidden = Boolean(card);
      root.querySelector("[data-u-map-dismiss]").hidden = !card;
      if (card) {
        const photo = root.querySelector("[data-u-selection-photo]");
        if (photo) {
          if (photo.tagName === "IMG") {
            photo.src = photo.src.replace(
              /[^/]+\.jpg$/,
              field(card, "kind") === "Apartment" ? "apartment_exterior.jpg" : "house_exterior.jpg",
            );
          } else {
            photo.setAttribute(
              "href",
              field(card, "kind") === "Apartment" ? "#property-photo-apartment" : "#property-photo-exterior",
            );
          }
        }
        for (const [key, value] of Object.entries({
          kind: field(card, "kind"),
          area: field(card, "area") || "Not provided",
          description: field(card, "description") || "",
          review: field(card, "review") || "",
        })) {
          const output = root.querySelector(`[data-u-selection-${key}]`);
          if (output) output.textContent = value;
        }
        if (saveButton) {
          saveButton.textContent = saved.has(id) ? "Saved to shortlist" : "Save property";
          saveButton.setAttribute("aria-pressed", String(saved.has(id)));
        }
        root.querySelector("[data-u-selection-price]").textContent = card.querySelector("strong").textContent;
        root.querySelector("[data-u-selection-layout]").textContent = card.querySelector("p").textContent;
        root.querySelector("[data-u-selection-location]").textContent =
          card.querySelector(".u-hint").textContent;
      }
      if (opening && card) placeSheet();
      root.dispatchEvent(new CustomEvent("uniform:map-select", { detail: { id }, bubbles: true }));
    }
    function update() {
      cards.forEach((card) => {
        card.hidden = filter.value !== "all" && field(card, "kind") !== filter.value;
      });
      pins.forEach((pin) => {
        pin.toggleAttribute("hidden", cards.find((card) => card.dataset.uRecord === pin.dataset.uPin).hidden);
      });
      const visible = cards.filter((card) => !card.hidden);
      if (!visible.some((card) => card.dataset.uRecord === selected)) select(null);
      root.dispatchEvent(
        new CustomEvent("uniform:map-filter", {
          detail: { ids: visible.map((card) => card.dataset.uRecord) },
          bubbles: true,
        }),
      );
      root.querySelector("[data-u-map-empty]").hidden = visible.length > 0;
      root.querySelector("[data-u-map-count]").textContent =
        `${visible.length} properties · ${visible.filter(located).length} on map`;
    }
    listen(root, "uniform:context-open", (event) => {
      const card = event.detail.trigger.closest("[data-u-record]");
      if (!card) return;
      event.detail.menu.querySelector('[data-u-context-action="save"]').textContent = saved.has(
        card.dataset.uRecord,
      )
        ? "Remove from shortlist"
        : "Save property";
      event.detail.menu.querySelector('[data-u-context-action="share"]').disabled =
        !navigator.share && !navigator.clipboard?.writeText;
    });
    listen(root, "uniform:context-action", (event) => {
      const card = event.detail.trigger.closest("[data-u-record]");
      if (!card) return;
      const id = card.dataset.uRecord;
      if (event.detail.action === "view") {
        trigger = card.querySelector("[data-u-select]");
        select(id);
        root.querySelector(".u-map__selection").focus({ preventScroll: true });
        revealDetails(true);
      } else if (event.detail.action === "save") {
        select(id);
        saveButton?.click();
        // The save button announces in full; the card shows a short result beside the control used.
        if (saveButton)
          feedback(
            event.detail.trigger,
            saved.has(id) ? "Saved to shortlist." : "Removed from shortlist.",
            "",
          );
      } else if (event.detail.action === "share") {
        const url = new URL(card.dataset.uShareUrl || location.href, location.href);
        if (!card.dataset.uShareUrl) {
          url.pathname = url.pathname.replace("/previews/", "/");
          url.hash = `property=${encodeURIComponent(id)}`;
        }
        const data = {
          title: card.querySelector("h2").textContent,
          text: `${card.querySelector("h2").textContent} · ${card.querySelector("strong").textContent} · Sample property`,
          url: url.href,
        };
        const native = typeof navigator.share === "function";
        const result = native ? navigator.share(data) : navigator.clipboard.writeText(data.url);
        result.then(
          () => feedback(event.detail.trigger, native ? "Property shared." : "Property link copied."),
          (error) => {
            if (error.name !== "AbortError") feedback(event.detail.trigger, "Property could not be shared.");
          },
        );
      }
    });
    listen(saveButton, "click", () => {
      if (!selected) return;
      if (saved.has(selected)) saved.delete(selected);
      else saved.add(selected);
      select(selected);
      summary.textContent = `${saved.has(selected) ? "Saved" : "Removed"} ${root.querySelector("[data-u-selection-title]").textContent}${saved.has(selected) ? " to" : " from"} shortlist. ${saved.size} saved.`;
    });
    listen(filter, "change", update);
    listen(root.querySelector("[data-u-map-clear]"), "click", () => {
      filter.value = "all";
      update();
      filter.focus();
    });
    root.querySelectorAll("[data-u-select], [data-u-pin]").forEach((control) =>
      listen(control, "click", (event) => {
        event.preventDefault();
        trigger = control;
        const id = control.dataset.uSelect || control.dataset.uPin;
        select(id);
        revealResult(cards.find((card) => card.dataset.uRecord === id));
        revealDetails(event.detail === 0);
      }),
    );
    root.querySelectorAll("[data-u-map-view]").forEach((button) =>
      listen(button, "click", () => {
        root.querySelector(".u-map__layout").dataset.uView = button.dataset.uMapView;
        const settings = root.querySelector("[data-u-map-gallery-controls]");
        if (settings) settings.hidden = button.dataset.uMapView !== "gallery";
        root
          .querySelectorAll("[data-u-map-view]")
          .forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
      }),
    );
    listen(root.querySelector("[data-u-map-columns]"), "change", (event) => {
      root.querySelector(".u-map__results").dataset.uColumns = event.target.value;
    });
    listen(root.querySelector("[data-u-map-card-size]"), "change", (event) => {
      root.querySelector(".u-map__results").dataset.uCardSize = event.target.value;
    });
    const stateControl = root.querySelector("[data-u-map-state]");
    function setMapState(state) {
      const surface = root.querySelector(".u-map__surface");
      surface.setAttribute("aria-busy", String(state === "loading"));
      surface.dataset.uState = state;
      // While loading the map stays in view (CSS reduces the notice to a progress track); only an
      // error covers it. Copy changes only for a visible notice, so hiding it never shows error text.
      root.querySelector("[data-u-map-notice]").hidden = state === "ready";
      root.querySelector("[data-u-map-retry]").hidden = state !== "error";
      if (state !== "ready") {
        root.querySelector("[data-u-map-notice-title]").textContent =
          state === "loading" ? "Bringing the map into view" : "The map couldn’t load";
        root.querySelector("[data-u-map-notice-copy]").textContent =
          state === "loading"
            ? "Keep exploring your results while the map loads."
            : "Your places are still here. Try again, or continue in the list.";
      }
      root.querySelector("[data-u-map-announcement]").textContent =
        state === "ready"
          ? "Map ready."
          : state === "loading"
            ? "Map loading. Results remain available."
            : "Map unavailable. Results remain available.";
      if (stateControl) stateControl.value = state;
      syncLocationView();
    }
    listen(stateControl, "change", () => setMapState(stateControl.value));
    listen(root.querySelector("[data-u-map-retry]"), "click", () => {
      root.dispatchEvent(new CustomEvent("uniform:map-retry", { bubbles: true }));
      (stateControl || filter).focus({ preventScroll: true });
    });
    listen(root.querySelector("[data-u-map-show-list]"), "click", () => {
      root.querySelector(".u-map__layout").dataset.uView = "list";
      root
        .querySelectorAll("[data-u-map-view]")
        .forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.uMapView === "list")));
      const first = cards.find((card) => !card.hidden);
      (first ? first.querySelector("button") : filter).focus({ preventScroll: true });
    });
    function dismiss() {
      select(null);
      if (trigger && trigger.getClientRects().length) trigger.focus({ preventScroll: true });
      else filter.focus({ preventScroll: true });
    }
    listen(root.querySelector("[data-u-map-dismiss]"), "click", dismiss);
    const details = root.querySelector(".u-map__selection");
    function dismissWithMotion() {
      if (details.dataset.uState === "dismissing") return;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        dismiss();
        return;
      }
      const id = selected;
      const finish = (event) => {
        if (event && event.target !== details) return;
        clearTimeout(timer);
        details.removeEventListener("animationend", finish);
        if (!abort.signal.aborted && selected === id) dismiss();
        delete details.dataset.uState;
      };
      details.addEventListener("animationend", finish);
      const timer = setTimeout(finish, 400);
      details.dataset.uState = "dismissing";
    }
    // On phones the details are a sheet on CSS scroll snap: the browser's own scroll physics drag it,
    // coast it and spring it back. The script places it when it opens and dismisses it once the scroll
    // has settled on the dismissed snap position.
    listen(details, "scroll", () => {
      clearTimeout(settle);
      if (sheetReady) settle = setTimeout(settleSheet, 120);
    });
    listen(root, "keydown", (event) => {
      if (event.target.closest("dialog[open]")) return;
      if (event.key === "Escape" && selected) {
        event.preventDefault();
        dismiss();
      }
    });
    listen(root, "keydown", (event) => {
      if (
        !["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key) ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      )
        return;
      const control = event.target.closest("[data-u-select]");
      if (!control) return;
      const visible = cards.filter((card) => !card.hidden);
      const index = visible.indexOf(control.closest("[data-u-record]"));
      if (index < 0) return;
      event.preventDefault();
      const next =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? visible.length - 1
            : Math.max(0, Math.min(visible.length - 1, index + (event.key === "ArrowDown" ? 1 : -1)));
      const card = visible[next];
      trigger = card.querySelector("[data-u-select]");
      select(card.dataset.uRecord);
      revealResult(card);
      trigger.focus({ preventScroll: true });
    });
    function preview(id) {
      root.dispatchEvent(new CustomEvent("uniform:map-preview", { detail: { id }, bubbles: true }));
      [...cards, ...pins].forEach((item) => {
        item.dataset.uPreview = String((item.dataset.uRecord || item.dataset.uPin) === id);
      });
    }
    listen(root, "pointerdown", (event) => {
      pointerType = event.pointerType;
    });
    listen(root, "keydown", () => {
      pointerType = "";
    });
    [...cards, ...pins].forEach((item) => {
      const id = item.dataset.uRecord || item.dataset.uPin;
      listen(item, "pointerenter", (event) => {
        if (event.pointerType !== "touch") preview(id);
      });
      listen(item, "pointerleave", () => preview(null));
      // A tap focuses what it touches; only keyboard and pointer focus previews the counterpart.
      listen(item, "focusin", () => preview(pointerType === "touch" ? null : id));
      listen(item, "focusout", () => preview(null));
    });
    const api = {
      preview,
      revealDetails,
      select(id, origin) {
        if (origin) trigger = origin;
        const card = cards.find((item) => item.dataset.uRecord === id && !item.hidden);
        if (id !== null && !card) throw new Error("Select a visible record id");
        select(id);
        revealResult(card);
        if (card && origin) revealDetails(false);
      },
      setState: setMapState,
      refresh: update,
      destroy() {
        abort.abort();
        clearTimeout(settle);
        clearTimeout(noteTimer);
        mounts.delete(root);
      },
    };
    mounts.set(root, api);
    update();
    const openShared = () => {
      const shared =
        new URLSearchParams(globalThis.location?.hash.slice(1)).get("property") ||
        root.dataset.uInitialRecord;
      const card = cards.find((card) => card.dataset.uRecord === shared);
      if (!card) return;
      if (card.hidden) {
        filter.value = "all";
        update();
      }
      select(shared);
    };
    listen(globalThis, "hashchange", openShared);
    openShared();
    return api;
  }
  const connections = new WeakMap();
  function connect(root, options) {
    if (connections.has(root)) return connections.get(root);
    const controller = mount(root, options);
    const abort = new AbortController();
    let renderer;
    try {
      renderer = (options.renderer || globalThis.UniformMapLibre).mount(
        root.querySelector(".u-map__canvas"),
        {
          ...options,
          onState: controller.setState,
          onPreview: controller.preview,
          onSelect(id, keyboard, origin) {
            controller.select(id, origin);
            if (keyboard) controller.revealDetails(true);
          },
        },
      );
    } catch (error) {
      controller.setState("error");
      controller.destroy();
      throw error;
    }
    for (const [event, callback] of [
      ["uniform:map-select", (event) => renderer.select(event.detail.id)],
      ["uniform:map-preview", (event) => renderer.preview(event.detail.id)],
      ["uniform:map-filter", (event) => renderer.filter(event.detail.ids)],
      ["uniform:map-retry", () => renderer.reload()],
    ])
      root.addEventListener(event, callback, { signal: abort.signal });
    controller.refresh();
    const initial = root.querySelector('[data-u-select][aria-pressed="true"]');
    if (initial) renderer.select(initial.dataset.uSelect);
    const connection = {
      reload: renderer.reload,
      destroy() {
        abort.abort();
        renderer.destroy();
        controller.destroy();
        connections.delete(root);
      },
    };
    connections.set(root, connection);
    return connection;
  }
  globalThis.UniformMapList = { mount, connect, fields: FIELDS };
})();
