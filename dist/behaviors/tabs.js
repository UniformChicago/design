// Uniform behavior "tabs": load it after behaviors/core.js.
(function (root) {
  const part = root.UniformInteractions?.[Symbol.for("uniform.part")];
  if (!part) {
    const error = new Error("behaviors/tabs.js needs behaviors/core.js, loaded before it; nothing was set up");
    (root.UniformErrors ??= []).push({ component: "tabs", error });
    return console.error("Uniform: tabs failed: " + error.message);
  }
  part((guard, translate, register, strings, api) => {
    register(
      "tabs",
      ".u-tabs",
      (tabs, { listen, cleanups }) => {
        const panels = [...tabs.children].filter((child) => child.matches(".u-tabs__panel[id]"));
        if (!panels.length) return;
        const doc = tabs.ownerDocument;
        let list = tabs.querySelector(":scope > .u-tabs__list");
        const built = !list;
        if (built) {
          list = doc.createElement("div");
          list.className = "u-tabs__list";
          tabs.prepend(list);
        }
        const addedOverflow = !list.classList.contains("u-overflow");
        list.classList.add("u-overflow");
        cleanups.push(() => {
          if (addedOverflow) list.classList.remove("u-overflow");
        });
        list.setAttribute("role", "tablist");
        const label = tabs.dataset.uTabsLabel;
        if (label && !list.hasAttribute("aria-label")) list.setAttribute("aria-label", label);
        const buttons = panels.map((panel) => {
          const tab = doc.createElement("button");
          tab.type = "button";
          tab.className = "u-tabs__tab";
          tab.id = `${panel.id}-tab`;
          tab.setAttribute("role", "tab");
          tab.setAttribute("aria-controls", panel.id);
          tab.textContent =
            panel.dataset.uTabLabel || panel.querySelector(".u-tabs__heading")?.textContent.trim() || panel.id;
          panel.setAttribute("role", "tabpanel");
          panel.setAttribute("aria-labelledby", tab.id);
          panel.tabIndex = 0;
          list.append(tab);
          return tab;
        });
        const select = (index, focus) => {
          buttons.forEach((tab, i) => {
            const on = i === index;
            tab.setAttribute("aria-selected", String(on));
            tab.tabIndex = on ? 0 : -1;
            panels[i].hidden = !on;
          });
          if (focus) {
            buttons[index].focus();
            buttons[index].scrollIntoView?.({ block: "nearest", inline: "nearest" });
          }
          return index;
        };
        const targeted = () => {
          let id = "";
          try {
            id = decodeURIComponent(doc.defaultView?.location.hash.slice(1) || "");
          } catch {}
          const target = id && doc.getElementById(id);
          return target ? panels.findIndex((panel) => panel.contains(target)) : -1;
        };
        let current = targeted();
        if (current < 0)
          current = Math.max(
            0,
            panels.findIndex((panel) => panel.hasAttribute("data-u-selected")),
          );
        select(current, false);
        const change = (index, focus) => {
          if (index === current) return focus && buttons[index].focus();
          current = select(index, focus);
          tabs.dispatchEvent(
            new CustomEvent("uniform:tab-change", { bubbles: true, detail: { index, id: panels[index].id } }),
          );
        };
        if (doc.defaultView)
          listen(doc.defaultView, "hashchange", () => {
            const index = targeted();
            if (index >= 0) change(index, false);
          });
        listen(list, "click", (event) => {
          const index = buttons.indexOf(event.target.closest?.(".u-tabs__tab"));
          if (index >= 0) change(index, true);
        });
        listen(list, "keydown", (event) => {
          if (event.altKey || event.ctrlKey || event.metaKey) return;
          const rtl = root.getComputedStyle(list).direction === "rtl";
          const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[event.key];
          const last = buttons.length - 1;
          const index =
            event.key === "Home"
              ? 0
              : event.key === "End"
                ? last
                : step
                  ? (current + step + last + 1) % (last + 1)
                  : -1;
          if (index < 0) return;
          event.preventDefault();
          change(index, true);
        });
        cleanups.push(() => {
          buttons.forEach((tab) => tab.remove());
          if (built) list.remove();
          else list.removeAttribute("role");
          for (const panel of panels) {
            panel.hidden = false;
            panel.removeAttribute("role");
            panel.removeAttribute("aria-labelledby");
            panel.removeAttribute("tabindex");
          }
          delete tabs.dataset.uReady;
        });
        tabs.dataset.uReady = "";
      },
      (tabs) => {
        tabs.querySelectorAll(":scope > .u-tabs__list > .u-tabs__tab").forEach((tab) => tab.remove());
        for (const panel of tabs.querySelectorAll(":scope > .u-tabs__panel")) panel.hidden = false;
      },
    );
  });
})(globalThis);
