// Page-side checks, then the same in a worker running Pyodide *without* the game's Python
// guard rails, to show what player code could reach if it got past them.
const attempt = async (fn) => {
  try { const v = await fn(); return "REACHED: " + String(v).slice(0, 100); }
  catch (e) { return "blocked: " + (e && e.name) + ": " + String(e && e.message).slice(0, 150); }
};

const page = {
  "typeof require": typeof require,
  "typeof process": typeof process,
  "typeof module": typeof module,
  "typeof Buffer": typeof Buffer,
  "movinDesktop keys": Object.keys(window.movinDesktop || {}).sort().join(","),
  "crossOriginIsolated": String(crossOriginIsolated),
  "eval": await attempt(() => eval("1 + 1")),
  "new Function": await attempt(() => new Function("return 1")()),
  "fetch https": await attempt(() => fetch("https://example.com/").then(r => r.status)),
  "fetch file": await attempt(() => fetch("file:///etc/passwd").then(r => r.status)),
  "fetch own file": await attempt(() => fetch("/index.html").then(r => r.status)),
  // Constructing succeeds; the CSP stops the script loading, so check whether it ever runs.
  "blob worker": await attempt(() => new Promise((resolve, reject) => {
    const w = new Worker(URL.createObjectURL(new Blob(["postMessage('ran')"], { type: "text/javascript" })));
    w.onmessage = e => resolve(e.data);
    w.onerror = () => reject(new Error("worker failed to load"));
    setTimeout(() => reject(new Error("worker never ran")), 1500);
  })),
  "window.open": await attempt(() => window.open("https://example.com/") ?? "null")
};

const worker = new Worker("probe-worker.js", { type: "module" });
const workerResult = await new Promise(resolve => {
  worker.onmessage = e => resolve(e.data);
  worker.onerror = e => resolve({ error: e.message });
});
document.getElementById("out").textContent = JSON.stringify({ page, worker: workerResult }, null, 1);
