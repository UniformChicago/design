// Records every Trusted Types violation the page reports, before any kit script runs.
window.__violations = [];
document.addEventListener("securitypolicyviolation", (event) => {
  window.__violations.push({
    directive: event.effectiveDirective,
    disposition: event.disposition,
    sample: event.sample,
    file: event.sourceFile,
    line: event.lineNumber,
  });
});
window.addEventListener("error", (event) => {
  window.__violations.push({ directive: "error", sample: String(event.message), file: event.filename });
});
