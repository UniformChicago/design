// Agent review: each .u-review bar turns a click on a [data-u-review] button (approve, edit, reject) into a
// cancelable `uniform:review` event on the bar, detail { decision, key }, where key is an idempotency key for
// that attempt, replaced after each decision. Approve applies at once: the bar goes to data-u-state="approved"
// and the toast part offers Undo for the window in data-u-undo (milliseconds, default 10000); Undo fires
// `uniform:review` with decision "undo" and sets the bar back to "pending". The applied sentence comes from
// data-u-applied. The script also formats every <time datetime> inside .u-provenance with Intl, in the page's
// language. The markup works without it.
// requires: toast
strings({
  "review.applied": "Approved. The change is applied.",
  "review.rejected": "Rejected. Nothing was applied.",
  "review.undone": "Approval undone.",
});
register(
  "review",
  ".u-review",
  (bar, { options, listen, cleanups }) => {
    const t = translate(bar, options);
    const status = bar.querySelector(".u-review__status");
    const say = (text) => {
      if (status) status.textContent = text;
    };
    const fresh = () =>
      root.crypto?.randomUUID ? root.crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
    let key = fresh();
    const announce = (decision) =>
      bar.dispatchEvent(
        new CustomEvent("uniform:review", { bubbles: true, cancelable: true, detail: { decision, key } }),
      );
    listen(bar, "click", (event) => {
      const button = event.target.closest?.("[data-u-review]");
      if (
        !button ||
        !bar.contains(button) ||
        bar.dataset.uState === "approved" ||
        bar.dataset.uState === "rejected"
      )
        return;
      const decision = button.dataset.uReview;
      if (!announce(decision)) return;
      key = fresh();
      if (decision === "reject") {
        bar.dataset.uState = "rejected";
        say(t("review.rejected"));
      } else if (decision === "approve") {
        bar.dataset.uState = "approved";
        const applied = bar.dataset.uApplied || t("review.applied");
        say(applied);
        api.toast?.(applied, {
          near: button,
          timeout: Number(bar.dataset.uUndo) || 10000,
          undo: () => {
            if (!announce("undo")) return;
            key = fresh();
            bar.dataset.uState = "pending";
            say(t("review.undone"));
            button.focus();
          },
        });
      }
    });
    bar.dataset.uState ||= "pending";
    bar.dataset.uReady = "";
    cleanups.push(() => delete bar.dataset.uReady);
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
