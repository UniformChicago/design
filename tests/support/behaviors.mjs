// Tests run the behavior scripts as they ship: assembled from interactions/ by the same code the build uses
// (the guard block injected, interactions.js built from its core and parts), without needing dist/.
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { behaviorScript } from "../../build/behaviors.mjs";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));

// The shipped text of dist/<name>.js, from source.
export const behaviorSource = (name) => behaviorScript(ROOT, name);

// Runs it in this realm, as a <script> would: it sets its Uniform* global on globalThis.
export const loadBehavior = (name) =>
  vm.runInThisContext(behaviorSource(name), { filename: `dist/${name}.js` });
