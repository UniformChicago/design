// Mounts the kit once the page has parsed; a file of its own so a strict CSP (script-src 'self') allows it.
document.addEventListener("DOMContentLoaded", () => UniformInteractions.mount(document));
