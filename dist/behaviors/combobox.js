// Uniform behavior "combobox": load it after behaviors/core.js.
(function (root) {
  const part = root.UniformInteractions?.[Symbol.for("uniform.part")];
  if (!part) {
    const error = new Error("behaviors/combobox.js needs behaviors/core.js, loaded before it; nothing was set up");
    (root.UniformErrors ??= []).push({ component: "combobox", error });
    return console.error("Uniform: combobox failed: " + error.message);
  }
  part((guard, translate, register, strings, api) => {
    strings({
      "combobox.loading": "Searching\u2026",
      "combobox.empty": "No matches for \u201c{query}\u201d.",
      "combobox.error": "Suggestions are unavailable. You can still search.",
      "combobox.offline": "You are offline. Suggestions return when you reconnect.",
      "combobox.count": { one: "{count} suggestion", other: "{count} suggestions" },
    });
    let comboboxes = 0;
    register("combobox", "[data-u-combobox]", (box, { options, listen, cleanups }) => {
      const input = box.querySelector("input:not([type='hidden'])");
      if (!input) return;
      const t = translate(box, options);
      const doc = box.ownerDocument;
      const make = (tag, className) => {
        const el = doc.createElement(tag);
        el.className = className;
        return el;
      };
      const datalist = input.list;
      const value = box.querySelector("input[type='hidden'][data-u-combobox-value]");
      const saved = [
        "id",
        "role",
        "aria-autocomplete",
        "aria-expanded",
        "aria-controls",
        "list",
        "autocomplete",
      ].map((name) => [name, input.getAttribute(name)]);
      if (!input.id) input.id = `u-combobox-${++comboboxes}`;
      const popup = make("div", "u-combobox__popup");
      const listbox = make("ul", "u-combobox__listbox");
      const message = make("p", "u-combobox__message");
      const status = make("span", "u-sr");
      popup.hidden = true;
      listbox.id = `${input.id}-listbox`;
      listbox.setAttribute("role", "listbox");
      const label = input.labels?.[0];
      if (label) listbox.setAttribute("aria-label", label.textContent.trim());
      status.setAttribute("role", "status");
      popup.append(listbox, message);
      const field = input.closest(".u-search") || input;
      field.after(popup);
      box.append(status);

      let items = [],
        active = -1,
        open = false,
        seq = 0,
        controller,
        pause,
        slow;
      const stop = () => {
        seq++;
        controller?.abort();
        clearTimeout(pause);
        clearTimeout(slow);
      };
      cleanups.push(() => {
        stop();
        popup.remove();
        status.remove();
        input.removeAttribute("aria-activedescendant");
        for (const [name, old] of saved)
          old === null ? input.removeAttribute(name) : input.setAttribute(name, old);
        delete box.dataset.uState;
        delete box.dataset.uReady;
      });
      input.setAttribute("role", "combobox");
      input.setAttribute("aria-autocomplete", "list");
      input.setAttribute("aria-expanded", "false");
      input.setAttribute("aria-controls", listbox.id);
      input.setAttribute("autocomplete", "off");
      input.removeAttribute("list");

      const state = (name) => (name ? (box.dataset.uState = name) : delete box.dataset.uState);
      const activate = (index) => {
        listbox.children[active]?.setAttribute("aria-selected", "false");
        active = index;
        const option = listbox.children[index];
        if (!option) return input.removeAttribute("aria-activedescendant");
        option.setAttribute("aria-selected", "true");
        input.setAttribute("aria-activedescendant", option.id);
        option.scrollIntoView?.({ block: "nearest" });
      };
      const place = () => {
        const css = popup.style;
        css.maxBlockSize = css.insetBlockEnd = css.marginBlockStart = "";
        const view = root.visualViewport;
        const top = view ? view.offsetTop : 0;
        const bottom = top + (view ? view.height : root.innerHeight);
        const at = field.getBoundingClientRect();
        const below = bottom - at.bottom - 8;
        const above = at.top - top - 8;
        if (popup.scrollHeight > below && above > below) {
          css.insetBlockEnd = `${box.getBoundingClientRect().bottom - at.top + 4}px`;
          css.marginBlockStart = "0";
          css.maxBlockSize = `${above}px`;
        } else {
          css.maxBlockSize = `${Math.max(below, 120)}px`;
          if (below < 120) popup.scrollIntoView?.({ block: "nearest" });
        }
      };
      const show = (on) => {
        open = on && doc.activeElement === input;
        popup.hidden = !open;
        input.setAttribute("aria-expanded", String(open));
        if (!open) activate(-1);
        else place();
      };
      const settle = (list, name, text, spoken = text) => {
        items = list;
        active = -1;
        input.removeAttribute("aria-activedescendant");
        listbox.replaceChildren(
          ...list.map((item, index) => {
            const option = make("li", "u-combobox__option");
            option.id = `${listbox.id}-${index}`;
            option.setAttribute("role", "option");
            option.setAttribute("aria-selected", "false");
            const text = make("span", "u-combobox__text");
            text.textContent = item.label;
            option.append(text);
            if (item.detail) {
              const detail = make("span", "u-combobox__detail");
              detail.textContent = item.detail;
              option.append(detail);
            }
            return option;
          }),
        );
        state(name);
        message.textContent = text;
        status.textContent = spoken;
        show(Boolean(list.length || text));
      };
      const normalize = (list) =>
        list
          .map((item) =>
            typeof item === "string"
              ? { value: item, label: item, detail: "" }
              : item && item.value != null
                ? {
                    value: String(item.value),
                    label: String(item.label ?? item.value),
                    detail: item.detail || "",
                  }
                : null,
          )
          .filter(Boolean);
      const fold = (text) => text.toLocaleLowerCase(t.locale).normalize("NFD").replace(/\p{M}/gu, "");
      const fromList = (query) => {
        const needle = fold(query);
        return [...(datalist?.options || [])]
          .map((option) => ({
            value: option.value,
            label: option.value,
            detail: option.label !== option.value ? option.label : "",
          }))
          .filter((item) => fold(`${item.label} ${item.detail}`).includes(needle))
          .slice(0, 10);
      };
      const run = (query) => {
        stop();
        const mine = seq;
        controller = new AbortController();
        let reply;
        box.dispatchEvent(
          new CustomEvent("uniform:combobox-search", {
            bubbles: true,
            detail: { query, signal: controller.signal, respond: (result) => (reply = result) },
          }),
        );
        slow = setTimeout(
          guard("combobox", () => mine === seq && settle([], "loading", t("combobox.loading"), "")),
          400,
        );
        const failed = () => {
          const text = t(root.navigator?.onLine === false ? "combobox.offline" : "combobox.error");
          settle([], "error", text);
        };
        Promise.resolve(reply === undefined ? fromList(query) : reply).then(
          (list) => {
            if (mine !== seq) return;
            clearTimeout(slow);
            if (!Array.isArray(list)) return failed();
            const found = normalize(list);
            if (found.length) settle(found, "", "", t("combobox.count", { count: found.length }));
            else settle([], "empty", t("combobox.empty", { query }));
          },
          (error) => {
            if (mine !== seq || error?.name === "AbortError") return;
            clearTimeout(slow);
            failed();
          },
        );
      };
      const choose = (index) => {
        const item = items[index];
        if (!item) return;
        input.value = item.label;
        if (value) value.value = item.value;
        show(false);
        input.dispatchEvent(new Event("change", { bubbles: true }));
        box.dispatchEvent(
          new CustomEvent("uniform:combobox-select", {
            bubbles: true,
            detail: { value: item.value, label: item.label },
          }),
        );
      };

      listen(input, "input", () => {
        if (value) value.value = "";
        const query = input.value.trim();
        stop();
        if (!query) return settle([], "", "", "");
        pause = setTimeout(
          guard("combobox", () => run(query)),
          250,
        );
      });
      listen(input, "keydown", (event) => {
        if (event.isComposing) return;
        const count = items.length;
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          if (!count) return;
          event.preventDefault();
          const down = event.key === "ArrowDown";
          if (!open) {
            show(true);
            if (!event.altKey) activate(down ? 0 : count - 1);
          } else if (event.altKey && !down) show(false);
          else activate(active < 0 ? (down ? 0 : count - 1) : (active + (down ? 1 : -1) + count) % count);
        } else if (event.key === "Enter") {
          if (open && active >= 0) {
            event.preventDefault();
            choose(active);
          }
        } else if (event.key === "Escape") {
          if (open) {
            event.preventDefault();
            show(false);
          } else if (input.value) {
            event.preventDefault();
            input.value = "";
            input.dispatchEvent(new Event("input", { bubbles: true }));
          }
        } else if (event.key === "Tab") show(false);
        else if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) activate(-1);
      });
      listen(input, "blur", () => show(false));
      listen(listbox, "mousedown", (event) => event.preventDefault());
      listen(listbox, "click", (event) => {
        const option = event.target.closest?.("[role='option']");
        if (option) choose([...listbox.children].indexOf(option));
      });
      box.dataset.uReady = "";
    });
  });
})(globalThis);
