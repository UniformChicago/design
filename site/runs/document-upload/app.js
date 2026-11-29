// App-owned: the upload call, the missing list and when Send unlocks.
UniformInteractions.mount(document);

const MAX_PHOTO_ID = 10 * 1024 * 1024;
const form = document.getElementById("docs-form");
const docs = [...form.querySelectorAll("[data-doc]")].map((panel) => ({
  panel,
  input: panel.querySelector("input[type=file]"),
  row: panel.querySelector(".u-file-row"),
  meter: panel.querySelector("progress"),
  title: panel.querySelector("h2").textContent,
  uploaded: false,
}));
const submit = document.getElementById("submit");
const hint = document.getElementById("submit-hint");

// Replace with a real upload (fetch to your server). Resolves when the file is stored.
function upload(file, onProgress) {
  return new Promise((resolve) => {
    let done = 0;
    const timer = setInterval(() => {
      done = Math.min(100, done + 20);
      onProgress(done);
      if (done === 100) (clearInterval(timer), resolve());
    }, 150);
  });
}

function render() {
  const missing = docs.filter((d) => !d.uploaded).map((d) => d.title);
  const have = docs.length - missing.length;
  document.getElementById("summary-text").textContent = `${have} of ${docs.length} documents added.`;
  UniformInteractions.setProgress(document.getElementById("summary-meter"), have);
  document.getElementById("missing-list").textContent = missing.join(", ");
  document.getElementById("missing-callout").hidden = !missing.length;
  submit.disabled = missing.length > 0;
  hint.textContent = missing.length ? "Add all three documents to send them." : "Everything is in. Send it to your agent.";
  for (const d of docs) {
    d.panel.querySelector("[data-doc-missing]").hidden = d.uploaded;
    d.panel.querySelector("[data-doc-done]").hidden = !d.uploaded;
  }
}

for (const d of docs) {
  d.input.addEventListener("change", async () => {
    d.uploaded = false;
    render();
    const file = d.input.files[0];
    if (d.input.hasAttribute("data-u-file")) {
      if (!file || !d.input.validity.valid) return; // the kit already shows the message
    } else if (file) {
      // The kit's file part accepts PDFs only, so the photo ID is checked here.
      const ok = (file.type.startsWith("image/") || file.type === "application/pdf") && file.size <= MAX_PHOTO_ID;
      d.input.setCustomValidity(ok ? "" : "Choose a photo or PDF up to 10 MB.");
      d.input.setAttribute("aria-invalid", String(!ok));
      d.row.dataset.uState = ok ? "selected" : "rejected";
      d.row.textContent = ok ? `${file.name} · selected` : "Choose a photo or PDF up to 10 MB.";
      if (!ok) return;
    } else {
      d.row.dataset.uState = "needed";
      d.row.textContent = "No file selected.";
      return;
    }
    d.meter.hidden = false;
    d.meter.value = 0;
    d.row.dataset.uState = "selected";
    d.row.textContent = `${file.name} · uploading…`;
    await upload(file, (p) => UniformInteractions.setProgress(d.meter, p));
    d.meter.hidden = true;
    d.uploaded = true;
    d.row.dataset.uState = "uploaded";
    d.row.textContent = `${file.name} · uploaded`;
    render();
  });
}

form.addEventListener("uniform:submit", (event) => {
  // Replace with a real POST of the document references.
  event.detail.waitUntil(
    new Promise((resolve) => setTimeout(resolve, 800)).then(() => {
      form.hidden = true;
      const sent = document.getElementById("sent");
      sent.hidden = false;
      sent.focus();
    }),
  );
});

render();
