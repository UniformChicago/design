// The one guard block every behavior script carries (see docs/debugging.md). Edit it only here: the build
// (build/behaviors.mjs) indents it into each script at the line that reads "// guard:inject".
// guard:begin (kept equal in every behavior file; see docs/debugging.md)
const guard = (name, fn, undo) =>
  function (...args) {
    const fail = (error) => {
      const list = (globalThis.UniformErrors ??= []);
      if (!list.some((e) => e.component == name && e.error?.name == error?.name)) {
        console.error(`Uniform: ${name} failed`, error);
        list.push({ component: name, error });
      }
      try {
        undo?.(...args);
      } catch {}
    };
    try {
      const result = fn.apply(this, args);
      return result?.then ? result.catch(fail) : result;
    } catch (error) {
      fail(error);
    }
  };
const script = globalThis.document?.currentScript?.src;
if (
  script &&
  (/[?&]u-debug(=|&|$)/.test(location.search) || globalThis.document.documentElement.dataset.uDebug != null)
)
  import(new URL("debug.js", script));
// guard:end
