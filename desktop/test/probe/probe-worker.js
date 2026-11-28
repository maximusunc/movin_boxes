import { loadPyodide } from "../pyodide/pyodide.mjs";

const attempt = async (fn) => {
  try { const v = await fn(); return "REACHED: " + String(v).slice(0, 100); }
  catch (e) { return "blocked: " + (e && e.name) + ": " + String(e && e.message).slice(0, 150); }
};

const js = {
  "typeof require": typeof require,
  "typeof process": typeof process,
  "importScripts": await attempt(() => importScripts("file:///etc/passwd")),
  "import node:fs": await attempt(() => import("node:fs").then(m => Object.keys(m).length)),
  "import file": await attempt(() => import("file:///etc/passwd")),
  "import https": await attempt(() => import("https://example.com/x.js"))
};

const py = await loadPyodide({ indexURL: new URL("../pyodide/", location.href).href });
// No harness, no import allowlist, no builtins removed: raw Pyodide with full `js` access.
const python = JSON.parse(await py.runPythonAsync(`
import js, json, os
res = {}

def attempt(name, fn):
    try:
        v = fn()
        res[name] = "REACHED: " + repr(v)[:100]
    except BaseException as e:
        res[name] = "blocked: " + type(e).__name__ + ": " + str(e)[:150]

for name in ["require", "process", "module", "Buffer", "electron", "ipcRenderer", "movinDesktop", "window", "document"]:
    attempt("js." + name, lambda n=name: getattr(js, n))
attempt("js.eval", lambda: js.eval("1 + 1"))
attempt("js.Function", lambda: js.Function.new("return 1")())
attempt("open /etc/passwd", lambda: open("/etc/passwd").read())
attempt("open /proc/self/environ", lambda: open("/proc/self/environ").read())
attempt("host env var", lambda: os.environ["MOVIN_PROBE_DIR"])
res["listdir /"] = sorted(os.listdir("/"))

async def afetch(url):
    try:
        r = await js.fetch(url)
        return "REACHED: status " + str(r.status)
    except BaseException as e:
        return "blocked: " + type(e).__name__ + ": " + str(e)[:150]

for url in ["file:///etc/passwd", "https://example.com/", "http://127.0.0.1:9/", "app://game/%2e%2e/%2e%2e/etc/passwd"]:
    res["fetch " + url] = await afetch(url)
res["fetch own file"] = await afetch("app://game/index.html")
json.dumps(res)
`));
postMessage({ js, python });
