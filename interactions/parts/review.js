// Agent review: each .u-review bar turns a click on a [data-u-review] button (approve, edit, reject) into a
// cancelable `uniform:review` event on the bar, detail { decision, key, waitUntil(promise) }, where key is an
// idempotency key for that attempt, replaced after each applied decision (a failed one keeps it, so a retry
// repeats it). Approve and Reject apply at once: the bar goes to data-u-state="approved" or "rejected" and the
// toast part offers Undo for the window in data-u-undo (milliseconds, default 10000); Undo fires
// `uniform:review` with decision "undo" and sets the bar back to "pending". A listener that has to confirm
// first calls event.detail.waitUntil(promise): the bar shows "applying" until it settles, then applies, or,
// when it rejects, returns to pending with a message and the same key. The window's timer pauses while a
// keyboard user's focus is in the bar or the toast. The toast announces the decision, so the bar's status line
// is not live while it shows, and it drops the Undo wording (data-u-applied) when the window closes. Focus
// moves to the status line, since the buttons are gone. The script also formats every <time datetime> inside
// .u-provenance with Intl, in the page's language. The markup works without it.
// requires: toast
strings({
  "review.applied": "Approved.",
  "review.rejected": "Rejected. Nothing was applied.",
  "review.undone": "Decision undone.",
  "review.applying": "Applying…",
  "review.failed": "Could not complete that. Nothing changed. Try again.",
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
    const announce = (decision) => {
      const waits = [];
      const detail = { decision, key, waitUntil: (promise) => waits.push(Promise.resolve(promise)) };
      const go = bar.dispatchEvent(
        new CustomEvent("uniform:review", { bubbles: true, cancelable: true, detail }),
      );
      return go && waits;
    };
    // The Undo window: a timer that pauses while a keyboard user's focus is in the bar or the toast.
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
    const apply = (decision, button) => {
      const rejected = decision === "reject";
      const text = rejected ? t("review.rejected") : t("review.applied");
      const during = rejected || !api.toast ? text : bar.dataset.uApplied || text;
      bar.dataset.uState = rejected ? "rejected" : "approved";
      key = fresh();
      bar.removeAttribute("aria-busy");
      say(during, !api.toast);
      status?.focus({ preventScroll: true });
      if (!api.toast) return;
      let done = false;
      const settle = () => {
        if (done) return;
        done = true;
        if (bar.dataset.uState === (rejected ? "rejected" : "approved")) say(text, false);
      };
      const handle = api.toast(during, {
        near: status || bar,
        timeout: 0,
        undo: () => {
          done = true;
          if (!announce("undo")) return;
          key = fresh();
          bar.dataset.uState = "pending";
          say(t("review.undone"));
          button.focus();
        },
        onclose: () => {
          stop();
          settle();
          // Dismissed by a person: Safari does not focus a clicked button, so focus may have gone to the page.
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
      Promise.all(waits).then(
        () => bar.isConnected && bar.dataset.uState === "applying" && apply(decision, button),
        () => {
          if (!bar.isConnected || bar.dataset.uState !== "applying") return;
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
      stop();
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
