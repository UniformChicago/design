// Page behavior: copy buttons, the "See it work" panel and the footer's current-page marker.
// Without script the commands stay readable and the panel stays hidden.
import { createDesignApi } from "./api.mjs";

// Module scripts run after the deferred behavior files, so the core is ready to mount the tabs.
globalThis.UniformInteractions?.mount(document);

for (const button of document.querySelectorAll("[data-a-copy]")) {
  button.hidden = false;
  button.addEventListener("click", async () => {
    const source = document.getElementById(button.dataset.aCopy);
    try {
      await navigator.clipboard.writeText(source.textContent.trim());
      button.textContent = "Copied";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(source);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      button.textContent = "Press Ctrl+C";
    }
    setTimeout(() => (button.textContent = "Copy"), 2000);
  });
}

const see = document.querySelector("#see-button");
const out = document.querySelector("#see-output");
const note = document.querySelector("#see-status");
see.hidden = false;
see.addEventListener("click", async () => {
  see.disabled = true;
  note.textContent = "Loading the catalog…";
  try {
    const catalog = await (await fetch("../dist/catalog.json")).json();
    const lines = JSON.stringify(createDesignApi(catalog).get_recipe({ id: "map-list" }), null, 2).split(
      "\n",
    );
    out.textContent = lines.slice(0, 40).join("\n") + "\n…";
    out.hidden = false;
    note.textContent = `The first 40 of ${lines.length} lines, as the get_recipe tool returns them.`;
  } catch {
    note.textContent = "The catalog could not be loaded. Open dist/catalog.json directly.";
  }
  see.disabled = false;
});

for (const link of document.querySelectorAll(".s-resource-footer a")) {
  if (new URL(link.href).pathname === location.pathname) link.setAttribute("aria-current", "page");
}
