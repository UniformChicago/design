// Uniform behavior "review": load it after behaviors/core.js.
(function (root) {
  const part = root.UniformInteractions?.[Symbol.for("uniform.part")];
  if (!part) {
    const error = new Error("behaviors/review.js needs behaviors/core.js, loaded before it; nothing was set up");
    (root.UniformErrors ??= []).push({ component: "review", error });
    return console.error("Uniform: review failed: " + error.message);
  }
  part((guard, translate, register, strings, api) => {
    strings({
      "review.applied": "Approved.",
      "review.rejected": "Rejected. Nothing was applied.",
      "review.undone": "Decision undone.",
      "review.applying": "Applying\u2026",
      "review.failed": "Could not complete that. Nothing changed. Try again.",
      "review.undoing": "Undoing\u2026",
      "review.undoFailed": "Could not undo that. The decision stands. Try again.",
    });
    register(
      "review",
      ".u-review",
      (bar, { options, listen, cleanups }) => {
        const t = translate(bar, options);
        const doc = bar.ownerDocument;
        const status = bar.querySelector(".u-review__status");
        if (status) status.tabIndex = -1;
        const say = (text, live = true) => {
          if (!status) return;
          status.setAttribute("aria-live", live ? "polite" : "off");
          status.textContent = text;
        };
        const fresh = () =>
          root.crypto?.randomUUID ? root.crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
        let key = fresh();
        let stop = () => {};
        let timed = false;
        let gone = false;
        let pending = null; // restores the earlier state when dispose cuts a wait short
        const announce = (decision) => {
          const waits = [];
          const detail = { decision, key, waitUntil: (promise) => waits.push(Promise.resolve(promise)) };
          const go = bar.dispatchEvent(
            new CustomEvent("uniform:review", { bubbles: true, cancelable: true, detail }),
          );
          return go && waits;
        };
        const open = (handle, wait, settle) => {
          let left = wait;
          let since = 0;
          let timer = 0;
          const inside = (node) =>
            !!node &&
            (!!doc.querySelector(".u-toaster")?.contains(node) ||
              (bar.contains(node) && node.matches(":focus-visible")));
          const run = () => {
            since = Date.now();
            timer = root.setTimeout(guard("review", end), left);
          };
          const hold = () => {
            if (!timer) return;
            root.clearTimeout(timer);
            timer = 0;
            left -= Date.now() - since;
          };
          const into = (event) => inside(event.target) && hold();
          const out = (event) => !timer && !inside(event.relatedTarget) && run();
          function end() {
            root.clearTimeout(timer);
            doc.removeEventListener("focusin", into);
            doc.removeEventListener("focusout", out);
            stop = () => {};
            timed = true;
            handle.close();
            timed = false;
            settle();
          }
          doc.addEventListener("focusin", into);
          doc.addEventListener("focusout", out);
          stop = end;
          if (!inside(doc.activeElement)) run();
        };
        const apply = (decision, button, again) => {
          const rejected = decision === "reject";
          const text = rejected ? t("review.rejected") : t("review.applied");
          const during = again || (rejected || !api.toast ? text : bar.dataset.uApplied || text);
          const decided = rejected ? "rejected" : "approved";
          bar.dataset.uState = decided;
          if (!again) key = fresh();
          bar.removeAttribute("aria-busy");
          say(during, !api.toast);
          status?.focus({ preventScroll: true });
          if (!api.toast) return;
          let done = false;
          const settle = () => {
            if (done) return;
            done = true;
            if (bar.dataset.uState === decided) say(text, false);
          };
          const handle = api.toast(during, {
            timeout: 0,
            undo: () => {
              done = true;
              const waits = announce("undo");
              if (!waits) {
                done = false;
                return settle();
              }
              const finish = () => {
                key = fresh();
                bar.dataset.uState = "pending";
                bar.removeAttribute("aria-busy");
                say(t("review.undone"));
                button.focus();
              };
              if (!waits.length) return finish();
              bar.dataset.uState = "applying";
              bar.setAttribute("aria-busy", "true");
              say(t("review.undoing"));
              pending = () => {
                bar.dataset.uState = decided;
                bar.removeAttribute("aria-busy");
              };
              const mine = pending;
              Promise.all(waits).then(
                () => {
                  if (gone || pending !== mine) return;
                  pending = null;
                  finish();
                },
                () => {
                  if (gone || pending !== mine) return;
                  pending = null;
                  apply(decision, button, t("review.undoFailed"));
                },
              );
            },
            onclose: () => {
              stop();
              settle();
              if (!timed && (!doc.activeElement || doc.activeElement === doc.body))
                status?.focus({ preventScroll: true });
            },
          });
          open(handle, Number(bar.dataset.uUndo) || 10000, settle);
        };
        listen(bar, "click", (event) => {
          const button = event.target.closest?.("[data-u-review]");
          const state = bar.dataset.uState;
          if (
            !button ||
            !bar.contains(button) ||
            state === "approved" ||
            state === "rejected" ||
            state === "applying"
          )
            return;
          const decision = button.dataset.uReview;
          const waits = announce(decision);
          if (!waits || (decision !== "approve" && decision !== "reject")) return;
          if (!waits.length) return apply(decision, button);
          bar.dataset.uState = "applying";
          bar.setAttribute("aria-busy", "true");
          say(t("review.applying"));
          const mine = (pending = () => {
            bar.dataset.uState = "pending";
            bar.removeAttribute("aria-busy");
          });
          Promise.all(waits).then(
            () => {
              if (gone || pending !== mine) return;
              pending = null;
              apply(decision, button);
            },
            () => {
              if (gone || pending !== mine) return;
              pending = null;
              bar.dataset.uState = "pending";
              bar.removeAttribute("aria-busy");
              say(t("review.failed"));
              button.focus();
            },
          );
        });
        bar.dataset.uState ||= "pending";
        bar.dataset.uReady = "";
        cleanups.push(() => {
          gone = true;
          stop();
          pending?.();
          pending = null;
          delete bar.dataset.uReady;
        });
      },
      (bar) => {
        delete bar.dataset.uReady;
      },
    );
    register("provenance", ".u-provenance", (label, { options }) => {
      const locale = options.locale || label.closest("[lang]")?.lang || undefined;
      for (const time of label.querySelectorAll("time[datetime]")) {
        const date = new Date(time.getAttribute("datetime"));
        if (Number.isNaN(date.getTime())) continue;
        try {
          time.textContent = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(
            date,
          );
        } catch {
          /* keep the markup's own text */
        }
      }
    });
  });
})(globalThis);
