// Runs Python (Pyodide) in the background so the page never freezes.
// Messages in:  {type:"init", tool}  then  {type:"request", id, method, path, headers, body}
// Messages out: {type:"status", text} {type:"ready"} {type:"response", id, status, headers, body} {type:"error", text}
importScripts("vendor/pyodide/pyodide.js");
let py = null, call = null;

const say = text => postMessage({ type: "status", text });

async function init(tool) {
  say("Starting Python (first start can take a minute)...");
  py = await loadPyodide({ indexURL: "vendor/pyodide/" });
  const pkgs = tool.pyodide || [];
  if (pkgs.length) { say("Loading " + pkgs.join(", ") + "..."); await py.loadPackage(pkgs); }
  if ((tool.wheels || []).length) {                // pure-python extras shipped with the app
    const idx = await (await fetch("vendor/wheels/index.json")).json();
    for (const w of tool.wheels) {
      say("Loading " + w + "...");
      if (!idx[w]) continue;
      py.unpackArchive(await (await fetch("vendor/wheels/" + idx[w])).arrayBuffer(), "wheel");
    }
  }
  say("Loading tool...");
  py.FS.mkdirTree("/tool");
  const files = await (await fetch("tools/" + tool.dir + "/files.json")).json();
  for (const f of files) {
    const data = new Uint8Array(await (await fetch("tools/" + tool.dir + "/" + encodeURI(f))).arrayBuffer());
    const full = "/tool/" + f;
    py.FS.mkdirTree(full.substring(0, full.lastIndexOf("/")));
    py.FS.writeFile(full, data);
  }
  py.FS.mkdirTree("/host");
  py.FS.writeFile("/host/fusehost.py", new Uint8Array(await (await fetch("py/fusehost.py")).arrayBuffer()));
  await py.runPythonAsync(`
import sys, json
sys.path.insert(0, "/host")
import fusehost
fusehost.load("/tool", ${JSON.stringify(tool.script)}, ${JSON.stringify(tool.argv || [])})
def _call(method, path, hdr_json, body):
    st, h, b = fusehost.request(method, path, json.loads(hdr_json), bytes(body.to_py()))
    return st, json.dumps(h), memoryview(b)
`);
  call = py.globals.get("_call");
}

onmessage = async e => {
  const m = e.data;
  try {
    if (m.type === "init") { await init(m.tool); postMessage({ type: "ready" }); }
    else if (m.type === "request") {
      const r = call(m.method, m.path, JSON.stringify(m.headers || {}), m.body || new Uint8Array(0));
      const [status, hjson, mv] = r.toJs ? r.toJs() : r;
      const buf = mv.getBuffer("u8"); const body = buf.data.slice(); buf.release(); mv.destroy?.(); r.destroy?.();
      postMessage({ type: "response", id: m.id, status, headers: JSON.parse(hjson), body }, [body.buffer]);
    }
  } catch (err) { postMessage({ type: "error", id: m.id, text: String(err && err.message || err) }); }
};
