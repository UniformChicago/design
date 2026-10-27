import { registerDesignTools } from "./api.mjs";
// WebMCP is an optional browser draft standard. The page shows one neutral line either way.
const tag = document.querySelector("#webmcp-tag");
try {
  // The current draft puts modelContext on document; early previews put it on navigator. Detect both.
  const result = await registerDesignTools(
    document.modelContext ?? navigator.modelContext,
    globalThis.UniformDesignCatalog,
  );
  if (result.supported) {
    window.addEventListener("pagehide", () => result.dispose(), { once: true });
    tag.textContent = `WebMCP: ${result.registered.length} read-only tools registered`;
  }
} catch {
  // Leave the neutral line: the static files and the local tools work without it.
}
