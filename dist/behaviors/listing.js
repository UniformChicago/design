// Uniform behavior "listing": load it after behaviors/core.js.
(function (root) {
  const part = root.UniformInteractions?.[Symbol.for("uniform.part")];
  if (!part) {
    const error = new Error("behaviors/listing.js needs behaviors/core.js, loaded before it; nothing was set up");
    (root.UniformErrors ??= []).push({ component: "listing", error });
    return console.error("Uniform: listing failed: " + error.message);
  }
  part((guard, translate, register, strings, api) => {
    strings({
      "listing.saved": "Saved to your shortlist.",
      "listing.unsaved": "Removed from your shortlist.",
      "listing.copied": "Link copied.",
      "listing.shared": "Link shared.",
      "listing.shareFailed": "The link could not be shared.",
    });
    register("listing", "[data-u-listing]", (page, { options, listen, cleanups }) => {
      const t = translate(page, options);
      const doc = page.ownerDocument;
      const toast = (message) => api.toast?.(message);
      const save = page.querySelector("[data-u-listing-save]");
      if (save)
        listen(save, "click", () => {
          const on = save.getAttribute("aria-pressed") !== "true";
          save.setAttribute("aria-pressed", String(on));
          toast(t(on ? "listing.saved" : "listing.unsaved"));
        });
      const share = page.querySelector("[data-u-listing-share]");
      if (share)
        listen(share, "click", async () => {
          const data = { title: doc.title, url: root.location.href };
          try {
            if (typeof root.navigator.share === "function") {
              await root.navigator.share(data);
              toast(t("listing.shared"));
            } else {
              await root.navigator.clipboard.writeText(data.url);
              toast(t("listing.copied"));
            }
          } catch (error) {
            if (error?.name !== "AbortError") toast(t("listing.shareFailed"));
          }
        });
      listen(page, "click", (event) => {
        if (event.target.closest?.("a[data-u-dialog-open]")) event.preventDefault();
      });
      for (const form of page.querySelectorAll("form[data-u-sample-form]")) {
        const dialog = form.closest("dialog");
        const done = dialog?.querySelector("[data-u-sample-done]");
        if (!done) continue;
        listen(form, "uniform:submit", (event) => {
          event.detail.waitUntil(Promise.resolve());
          form.hidden = true;
          done.hidden = false;
          done.focus({ preventScroll: true });
        });
        listen(dialog, "close", () => {
          form.reset();
          form.hidden = false;
          done.hidden = true;
        });
      }
      for (const link of page.querySelectorAll("[data-u-plan] [data-u-plan-room]")) {
        listen(link, "click", (event) => {
          if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          const room = link.dataset.uPlanRoom;
          const target = [...page.querySelectorAll(".u-gallery--rooms a[data-u-plan-room]")].find(
            (photo) => photo.dataset.uPlanRoom === room,
          );
          if (!target) return;
          event.preventDefault();
          target.click();
        });
      }
      const links = [...page.querySelectorAll(".u-listing__nav a[href^='#']")];
      if (root.IntersectionObserver && links.length) {
        const sections = links
          .map((link) => doc.getElementById(link.getAttribute("href").slice(1)))
          .filter(Boolean);
        const seen = new Set();
        const observer = new root.IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (entry.isIntersecting) seen.add(entry.target);
              else seen.delete(entry.target);
            }
            const current = sections.find((section) => seen.has(section));
            for (const link of links)
              if (current && doc.getElementById(link.getAttribute("href").slice(1)) === current)
                link.setAttribute("aria-current", "location");
              else link.removeAttribute("aria-current");
          },
          { rootMargin: "-10% 0px -70% 0px" },
        );
        sections.forEach((section) => observer.observe(section));
        cleanups.push(() => {
          observer.disconnect();
          for (const link of links) link.removeAttribute("aria-current");
        });
      }
      const hero = page.querySelector(".u-listing__mosaic img");
      const moves = () => root.top === root && !root.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (hero) {
        const name = () => {
          hero.style.viewTransitionName = "u-photo";
        };
        const clear = () => {
          hero.style.viewTransitionName = "";
        };
        listen(root, "pageswap", (event) => {
          if (event.viewTransition && moves()) name();
        });
        listen(root, "pagereveal", (event) => {
          if (!event.viewTransition || !moves()) return;
          name();
          event.viewTransition.finished.then(clear, clear);
        });
      }
      page.dataset.uReady = "";
    });
  });
})(globalThis);
