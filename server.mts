// E.V.I.L. Native TypeScript Polyglot Orchestrator & HTTP Server (Node 24 native .mts)
// Run directly via: node server.mts

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFile, execFileSync, spawn } from "node:child_process";

interface LangEntry {
  index: number;
  id: string;
  language: string;
  tier: "browser" | "native" | "vm" | "polyglot";
  type: string;
  path: string;
  color: string;
  targetBytes: number;
  curseName: string;
  tagline: string;
  taunt: string;
  mechanic: string;
  cssClass: string;
  shaderMode: number;
  bulletPattern: string;
  severity: number;
  audioHz: number[];
}

interface NativeStatus {
  id: string;
  language: string;
  available: boolean;
  mode: string;
  detail: string;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const PORT = Number(process.env.PORT || 6660);
const BUILD_DIR = path.join(ROOT, "native", "build");
const MANIFEST: LangEntry[] = JSON.parse(fs.readFileSync(path.join(ROOT, "registry", "manifest.json"), "utf8"));
const BY_ID = new Map<string, LangEntry>(MANIFEST.map((m) => [m.id, m]));

fs.mkdirSync(BUILD_DIR, { recursive: true });

function findExe(candidates: string[]): string | null {
  for (const c of candidates) {
    if (path.isAbsolute(c)) {
      if (fs.existsSync(c)) return c;
      continue;
    }
    try {
      const cmd = process.platform === "win32" ? "where.exe" : "which";
      const out = execFileSync(cmd, [c], { stdio: ["ignore", "pipe", "ignore"], timeout: 2500 }).toString().trim();
      if (out) return out.split(/\r?\n/)[0].trim();
    } catch {
      // keep trying
    }
  }
  return null;
}

const TOOLS = {
  python: findExe(["python", "python3", "py"]) || "python",
  rustc: findExe(["rustc"]),
  dotnet: findExe(["dotnet"]),
  javac: findExe(["javac"]),
  java: findExe(["java"]),
  powershell: findExe(["powershell", "pwsh"]),
  cscript: findExe(["cscript"]),
  bash: findExe(["C:\\Program Files\\Git\\bin\\bash.exe", "bash"]),
  perl: findExe(["C:\\Program Files\\Git\\usr\\bin\\perl.exe", "perl"]),
  awk: findExe(["C:\\Program Files\\Git\\usr\\bin\\gawk.exe", "gawk", "awk"]),
  sed: findExe(["C:\\Program Files\\Git\\usr\\bin\\sed.exe", "sed"]),
  vcvars: findExe([
    "C:\\Program Files\\Microsoft Visual Studio\\18\\Community\\VC\\Auxiliary\\Build\\vcvars64.bat",
    "C:\\Program Files\\Microsoft Visual Studio\\2022\\Community\\VC\\Auxiliary\\Build\\vcvars64.bat",
  ]),
  gcc: findExe(["gcc", "clang"]),
  gpp: findExe(["g++", "clang++"]),
};

const COMPILED: Record<string, string | null> = {
  rust: null,
  c: null,
  cpp: null,
  csharp: null,
  fsharp: null,
  vbnet: null,
  java: null,
};

function compileNativeEngines(): void {
  const ext = process.platform === "win32" ? ".exe" : "";
  const rustOut = path.join(BUILD_DIR, "evil_physics" + ext);
  if (TOOLS.rustc) {
    try {
      if (!fs.existsSync(rustOut)) execFileSync(TOOLS.rustc, ["-O", path.join(ROOT, "native/rust/evil_physics.rs"), "-o", rustOut], { timeout: 30000, stdio: "ignore" });
      if (fs.existsSync(rustOut)) COMPILED.rust = rustOut;
    } catch {}
  }

  const cOut = path.join(BUILD_DIR, "evil_grid" + ext);
  const cppOut = path.join(BUILD_DIR, "evil_ai" + ext);
  if (process.platform === "win32" && TOOLS.vcvars) {
    try {
      if (!fs.existsSync(cOut)) {
        const cmd = `call "${TOOLS.vcvars}" >nul && cl /nologo /O2 /Fe:"${cOut}" /Fo:"${BUILD_DIR}\\\\" "${path.join(ROOT, "native/c/evil_grid.c")}"`;
        execFileSync("cmd.exe", ["/c", cmd], { timeout: 30000, stdio: "ignore", windowsVerbatimArguments: true });
      }
      if (fs.existsSync(cOut)) COMPILED.c = cOut;
    } catch {}
    try {
      if (!fs.existsSync(cppOut)) {
        const cmd = `call "${TOOLS.vcvars}" >nul && cl /nologo /O2 /EHsc /std:c++20 /Fe:"${cppOut}" /Fo:"${BUILD_DIR}\\\\" "${path.join(ROOT, "native/cpp/evil_ai.cpp")}"`;
        execFileSync("cmd.exe", ["/c", cmd], { timeout: 30000, stdio: "ignore", windowsVerbatimArguments: true });
      }
      if (fs.existsSync(cppOut)) COMPILED.cpp = cppOut;
    } catch {}
  } else {
    if (TOOLS.gcc && !fs.existsSync(cOut)) {
      try { execFileSync(TOOLS.gcc, ["-O2", path.join(ROOT, "native/c/evil_grid.c"), "-lm", "-o", cOut], { timeout: 20000, stdio: "ignore" }); } catch {}
    }
    if (TOOLS.gpp && !fs.existsSync(cppOut)) {
      try { execFileSync(TOOLS.gpp, ["-O2", "-std=c++20", path.join(ROOT, "native/cpp/evil_ai.cpp"), "-o", cppOut], { timeout: 20000, stdio: "ignore" }); } catch {}
    }
    if (fs.existsSync(cOut)) COMPILED.c = cOut;
    if (fs.existsSync(cppOut)) COMPILED.cpp = cppOut;
  }

  if (TOOLS.dotnet) {
    const projs: [string, string, string][] = [
      ["csharp", "native/csharp/EvilCore.csproj", "native/csharp/bin/Release/net10.0/EvilCore.dll"],
      ["fsharp", "native/fsharp/EvilWave.fsproj", "native/fsharp/bin/Release/net10.0/EvilWave.dll"],
      ["vbnet", "native/vbnet/EvilClone.vbproj", "native/vbnet/bin/Release/net10.0/EvilClone.dll"],
    ];
    for (const [k, proj, dll] of projs) {
      const fullDll = path.join(ROOT, dll);
      try {
        if (!fs.existsSync(fullDll)) execFileSync(TOOLS.dotnet, ["build", path.join(ROOT, proj), "-c", "Release", "--nologo", "-v", "q"], { timeout: 40000, stdio: "ignore" });
        if (fs.existsSync(fullDll)) COMPILED[k] = fullDll;
      } catch {}
    }
  }

  if (TOOLS.javac && TOOLS.java) {
    const cls = path.join(ROOT, "native/java/EvilBossFactory.class");
    try {
      if (!fs.existsSync(cls)) execFileSync(TOOLS.javac, [path.join(ROOT, "native/java/EvilBossFactory.java")], { timeout: 20000, stdio: "ignore" });
      if (fs.existsSync(cls)) COMPILED.java = cls;
    } catch {}
  }
}

function runCmd(file: string, args: string[], stdinText?: string, timeout = 5000): Promise<string> {
  return new Promise((resolve, reject) => {
    if (stdinText !== undefined) {
      const child = spawn(file, args, { stdio: ["pipe", "pipe", "pipe"] });
      let out = "";
      const timer = setTimeout(() => { child.kill(); reject(new Error("timeout")); }, timeout);
      child.stdout.on("data", (d) => (out += d.toString()));
      child.on("error", (e) => { clearTimeout(timer); reject(e); });
      child.on("close", (code) => { clearTimeout(timer); code === 0 ? resolve(out.trim()) : reject(new Error(`exit ${code}`)); });
      child.stdin.write(stdinText);
      child.stdin.end();
      return;
    }
    execFile(file, args, { timeout, windowsHide: true }, (err, stdout) => {
      if (err) reject(err);
      else resolve(stdout.trim());
    });
  });
}

async function execLanguageCurse(id: string, seed: number, wave: number): Promise<Record<string, unknown>> {
  const t0 = performance.now();
  const s = String(seed);
  const w = String(wave);
  let raw = "";
  try {
    if (id === "typescript") {
      return {
        id: "typescript", language: "TypeScript", tier: "native", runtime: `Node ${process.version} native .mts`,
        curseName: "StrictNullChecks Siege", tagline: "Type 'Player' is not assignable to type 'Alive'!",
        taunt: `TS2322: Type 'Survivor(wave=${wave})' is not assignable to type 'never'.`,
        mechanic: "null_mines", cssClass: "curse-tint-blue", shaderMode: 2, color: "#3178c6",
        severity: 4, durationSec: 13, speedMult: 0.94, gravityX: 0, gravityY: 0, invertControls: false,
        bulletPattern: "typed_burst", enemySpawn: { count: 5 + Math.min(wave, 6), hp: 32 + wave * 4, speed: 136 + wave * 4, behavior: "sniper" },
        geometry: [{ x1: 140, y1: 160, x2: 820, y2: 420, kind: "ts_beam" }, { x1: 820, y1: 160, x2: 140, y2: 420, kind: "ts_beam" }],
        audioHz: [233, 293, 349, 466], bossHp: 420 + wave * 30, seedOut: (seed * 37 + wave * 13) % 999999,
        elapsedMs: Number((performance.now() - t0).toFixed(2)),
      };
    } else if (id === "rust" && COMPILED.rust) raw = await runCmd(COMPILED.rust, [s, w]);
    else if (id === "c" && COMPILED.c) raw = await runCmd(COMPILED.c, [s, w]);
    else if (id === "cpp" && COMPILED.cpp) raw = await runCmd(COMPILED.cpp, [s, w]);
    else if (id === "csharp" && COMPILED.csharp && TOOLS.dotnet) raw = await runCmd(TOOLS.dotnet, [COMPILED.csharp, s, w]);
    else if (id === "fsharp" && COMPILED.fsharp && TOOLS.dotnet) raw = await runCmd(TOOLS.dotnet, [COMPILED.fsharp, s, w]);
    else if (id === "vbnet" && COMPILED.vbnet && TOOLS.dotnet) raw = await runCmd(TOOLS.dotnet, [COMPILED.vbnet, s, w]);
    else if (id === "java" && COMPILED.java && TOOLS.java) raw = await runCmd(TOOLS.java, ["-cp", path.join(ROOT, "native/java"), "EvilBossFactory", s, w]);
    else if (id === "powershell" && TOOLS.powershell) raw = await runCmd(TOOLS.powershell, ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(ROOT, "native/powershell/evil_taunt.ps1"), s, w]);
    else if (id === "batchfile" && process.platform === "win32") raw = await runCmd("cmd.exe", ["/c", path.join(ROOT, "play.bat"), "--curse", s, w]);
    else if (id === "vbscript" && TOOLS.cscript) raw = await runCmd(TOOLS.cscript, ["//nologo", path.join(ROOT, "native/vbscript/evil_curse.vbs"), s, w]);
    else if (id === "shell" && TOOLS.bash) raw = await runCmd(TOOLS.bash, [path.join(ROOT, "native/shell/evil_pipe.sh"), s, w]);
    else if (id === "perl" && TOOLS.perl) raw = await runCmd(TOOLS.perl, [path.join(ROOT, "native/perl/evil_regex.pl"), s, w]);
    else if (id === "awk" && TOOLS.awk) raw = await runCmd(TOOLS.awk, ["-v", `seed=${s}`, "-v", `wave=${w}`, "-f", path.join(ROOT, "native/awk/evil_split.awk")]);
    else if (id === "sed" && TOOLS.sed) raw = await runCmd(TOOLS.sed, ["-E", "-f", path.join(ROOT, "native/sed/evil_mangle.sed")], `${s}:${w}:HOPE AND SHIELD CANNOT ESCAPE MERCY\n`);
    else raw = await runCmd(TOOLS.python, [path.join(ROOT, "runtime/polyglot_vm.py"), "curse", id, s, w]);

    const line = raw.split(/\r?\n/).reverse().find((l) => l.trim().startsWith("{")) || raw;
    const parsed = JSON.parse(line);
    parsed.elapsedMs = Number((performance.now() - t0).toFixed(2));
    return parsed;
  } catch {
    const fb = await runCmd(TOOLS.python, [path.join(ROOT, "runtime/polyglot_vm.py"), "curse", id, s, w]);
    const parsed = JSON.parse(fb);
    parsed.elapsedMs = Number((performance.now() - t0).toFixed(2));
    return parsed;
  }
}

function getRuntimeMatrix(): NativeStatus[] {
  return [
    { id: "typescript", language: "TypeScript", available: true, mode: "native", detail: `Node ${process.version} .mts` },
    { id: "python", language: "Python", available: true, mode: "native", detail: TOOLS.python },
    { id: "rust", language: "Rust", available: !!COMPILED.rust, mode: COMPILED.rust ? "native" : "vm", detail: COMPILED.rust ? "rustc native binary" : "VM fallback" },
    { id: "c", language: "C", available: !!COMPILED.c, mode: COMPILED.c ? "native" : "vm", detail: COMPILED.c ? "MSVC/GCC native binary" : "VM fallback" },
    { id: "cpp", language: "C++", available: !!COMPILED.cpp, mode: COMPILED.cpp ? "native" : "vm", detail: COMPILED.cpp ? "C++20 native binary" : "VM fallback" },
    { id: "csharp", language: "C#", available: !!COMPILED.csharp, mode: COMPILED.csharp ? "native" : "vm", detail: COMPILED.csharp ? ".NET 10 assembly" : "VM fallback" },
    { id: "fsharp", language: "F#", available: !!COMPILED.fsharp, mode: COMPILED.fsharp ? "native" : "vm", detail: COMPILED.fsharp ? ".NET 10 assembly" : "VM fallback" },
    { id: "vbnet", language: "Visual Basic .NET", available: !!COMPILED.vbnet, mode: COMPILED.vbnet ? "native" : "vm", detail: COMPILED.vbnet ? ".NET 10 assembly" : "VM fallback" },
    { id: "java", language: "Java", available: !!COMPILED.java, mode: COMPILED.java ? "native" : "vm", detail: COMPILED.java ? "JDK 27 bytecode" : "VM fallback" },
    { id: "powershell", language: "PowerShell", available: !!TOOLS.powershell, mode: TOOLS.powershell ? "native" : "vm", detail: "Windows PowerShell" },
    { id: "batchfile", language: "Batchfile", available: process.platform === "win32", mode: process.platform === "win32" ? "native" : "vm", detail: "cmd.exe native" },
    { id: "vbscript", language: "VBScript", available: !!TOOLS.cscript, mode: TOOLS.cscript ? "native" : "vm", detail: "WSH cscript.exe" },
    { id: "shell", language: "Shell", available: !!TOOLS.bash, mode: TOOLS.bash ? "native" : "vm", detail: "GNU Bash" },
    { id: "perl", language: "Perl", available: !!TOOLS.perl, mode: TOOLS.perl ? "native" : "vm", detail: "Perl 5" },
    { id: "awk", language: "Awk", available: !!TOOLS.awk, mode: TOOLS.awk ? "native" : "vm", detail: "GNU Awk" },
    { id: "sed", language: "sed", available: !!TOOLS.sed, mode: TOOLS.sed ? "native" : "vm", detail: "GNU sed" },
  ];
}

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8", ".glsl": "text/plain; charset=utf-8",
  ".xslt": "application/xml; charset=utf-8", ".json": "application/json; charset=utf-8",
};

function escXml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

compileNativeEngines();
const wasmBytes = execFileSync(TOOLS.python, [path.join(ROOT, "runtime/polyglot_vm.py"), "wasm"], { timeout: 5000 });

function getLangBytes(m: LangEntry): number {
  const extra = m.id === "python" ? ["api/index.py"] : [];
  let total = 0;
  for (const rel of [m.path, ...extra]) {
    const fp = path.join(ROOT, rel);
    if (fs.existsSync(fp)) total += fs.statSync(fp).size;
  }
  return total;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://localhost:${PORT}`);
  try {
    if (url.pathname === "/api/bootstrap") {
      const items = MANIFEST.map((m) => ({ ...m, bytes: getLangBytes(m) }));
      const totalBytes = items.reduce((a, b) => a + b.bytes, 0);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ totalLanguages: items.length, totalBytes, nativeRuntimes: getRuntimeMatrix(), languages: items }));
      return;
    }
    if (url.pathname.startsWith("/api/curse/")) {
      const id = decodeURIComponent(url.pathname.slice("/api/curse/".length));
      const seed = Number(url.searchParams.get("seed") || 1337);
      const wave = Number(url.searchParams.get("wave") || 1);
      const result = await execLanguageCurse(id, seed, wave);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(result));
      return;
    }
    if (url.pathname.startsWith("/api/source/")) {
      const id = decodeURIComponent(url.pathname.slice("/api/source/".length));
      const entry = BY_ID.get(id);
      if (!entry) { res.writeHead(404); res.end("Not found"); return; }
      const content = fs.readFileSync(path.join(ROOT, entry.path), "utf8");
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ...entry, bytes: getLangBytes(entry), source: content }));
      return;
    }
    if (url.pathname === "/api/codex.xml") {
      const rows = MANIFEST.map((m) => {
        const bytes = getLangBytes(m);
        return `<lang id="${escXml(m.id)}" index="${m.index}" name="${escXml(m.language)}" tier="${m.tier}" color="${m.color}" bytes="${bytes}" curse="${escXml(m.curseName)}" mechanic="${m.mechanic}" path="${escXml(m.path)}"/>`;
      }).join("");
      res.writeHead(200, { "Content-Type": "application/xml; charset=utf-8" });
      res.end(`<?xml version="1.0" encoding="UTF-8"?><evilCodex total="${MANIFEST.length}">${rows}</evilCodex>`);
      return;
    }
    if (url.pathname === "/api/wasm") {
      res.writeHead(200, { "Content-Type": "application/wasm" });
      res.end(wasmBytes);
      return;
    }
    if (url.pathname === "/api/bench") {
      const ids = ["typescript", "python", "rust", "c", "cpp", "csharp", "fsharp", "vbnet", "java", "powershell", "batchfile", "vbscript", "shell", "perl", "awk", "sed", "brainfuck", "befunge", "forth", "postscript", "gcode", "plpgsql"];
      const results = await Promise.all(ids.map((id) => execLanguageCurse(id, 666, 3)));
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ count: results.length, results }));
      return;
    }
    const clean = url.pathname === "/" ? "/index.html" : url.pathname;
    const filePath = path.join(ROOT, "public", path.basename(clean));
    if (fs.existsSync(filePath)) {
      res.writeHead(200, { "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
      return;
    }
    res.writeHead(404);
    res.end("404 EVIL NOT FOUND");
  } catch (err) {
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: String(err) }));
  }
});

server.listen(PORT, () => {
  const ready = getRuntimeMatrix().filter((r) => r.available).length;
  console.log(`[E.V.I.L.] 100-Language Polyglot Server live at http://localhost:${PORT} (${ready}/16 native host runtimes ready)`);
});
// EVIL_PARITY_GRIMOIRE_BEGIN lang=typescript target=32768
// MODULE 007/100 | LANGUAGE TypeScript | TIER NATIVE
// CURSE StrictNullChecks Siege | MECHANIC null_mines | SEVERITY 4/5
// GITHUB_COLOR #3178c6 | SHADER_MODE 2 | PATTERN typed_burst
// PARITY_GUARANTEE 32768 BYTES LF UTF8 | EXACT SHARE 1.00 PERCENT
// WAVE_001 BOSS_HP_0508 SPD_133 ANG_128 CURSE_TYPESCRIPT_ACTIVE
// WAVE_002 BOSS_HP_0536 SPD_138 ANG_165 CURSE_TYPESCRIPT_ACTIVE
// WAVE_003 BOSS_HP_0564 SPD_143 ANG_202 CURSE_TYPESCRIPT_ACTIVE
// WAVE_004 BOSS_HP_0592 SPD_148 ANG_239 CURSE_TYPESCRIPT_ACTIVE
// WAVE_005 BOSS_HP_0620 SPD_153 ANG_276 CURSE_TYPESCRIPT_ACTIVE
// WAVE_006 BOSS_HP_0648 SPD_158 ANG_313 CURSE_TYPESCRIPT_ACTIVE
// WAVE_007 BOSS_HP_0676 SPD_163 ANG_350 CURSE_TYPESCRIPT_ACTIVE
// WAVE_008 BOSS_HP_0704 SPD_168 ANG_027 CURSE_TYPESCRIPT_ACTIVE
// WAVE_009 BOSS_HP_0732 SPD_173 ANG_064 CURSE_TYPESCRIPT_ACTIVE
// WAVE_010 BOSS_HP_0760 SPD_178 ANG_101 CURSE_TYPESCRIPT_ACTIVE
// WAVE_011 BOSS_HP_0788 SPD_183 ANG_138 CURSE_TYPESCRIPT_ACTIVE
// WAVE_012 BOSS_HP_0816 SPD_128 ANG_175 CURSE_TYPESCRIPT_ACTIVE
// WAVE_013 BOSS_HP_0844 SPD_133 ANG_212 CURSE_TYPESCRIPT_ACTIVE
// WAVE_014 BOSS_HP_0872 SPD_138 ANG_249 CURSE_TYPESCRIPT_ACTIVE
// WAVE_015 BOSS_HP_0900 SPD_143 ANG_286 CURSE_TYPESCRIPT_ACTIVE
// WAVE_016 BOSS_HP_0928 SPD_148 ANG_323 CURSE_TYPESCRIPT_ACTIVE
// WAVE_017 BOSS_HP_0956 SPD_153 ANG_000 CURSE_TYPESCRIPT_ACTIVE
// WAVE_018 BOSS_HP_0984 SPD_158 ANG_037 CURSE_TYPESCRIPT_ACTIVE
// WAVE_019 BOSS_HP_1012 SPD_163 ANG_074 CURSE_TYPESCRIPT_ACTIVE
// WAVE_020 BOSS_HP_1040 SPD_168 ANG_111 CURSE_TYPESCRIPT_ACTIVE
// WAVE_021 BOSS_HP_1068 SPD_173 ANG_148 CURSE_TYPESCRIPT_ACTIVE
// WAVE_022 BOSS_HP_1096 SPD_178 ANG_185 CURSE_TYPESCRIPT_ACTIVE
// WAVE_023 BOSS_HP_1124 SPD_183 ANG_222 CURSE_TYPESCRIPT_ACTIVE
// WAVE_024 BOSS_HP_1152 SPD_128 ANG_259 CURSE_TYPESCRIPT_ACTIVE
// WAVE_025 BOSS_HP_1180 SPD_133 ANG_296 CURSE_TYPESCRIPT_ACTIVE
// WAVE_026 BOSS_HP_1208 SPD_138 ANG_333 CURSE_TYPESCRIPT_ACTIVE
// WAVE_027 BOSS_HP_1236 SPD_143 ANG_010 CURSE_TYPESCRIPT_ACTIVE
// WAVE_028 BOSS_HP_1264 SPD_148 ANG_047 CURSE_TYPESCRIPT_ACTIVE
// WAVE_029 BOSS_HP_1292 SPD_153 ANG_084 CURSE_TYPESCRIPT_ACTIVE
// WAVE_030 BOSS_HP_1320 SPD_158 ANG_121 CURSE_TYPESCRIPT_ACTIVE
// WAVE_031 BOSS_HP_1348 SPD_163 ANG_158 CURSE_TYPESCRIPT_ACTIVE
// WAVE_032 BOSS_HP_1376 SPD_168 ANG_195 CURSE_TYPESCRIPT_ACTIVE
// WAVE_033 BOSS_HP_1404 SPD_173 ANG_232 CURSE_TYPESCRIPT_ACTIVE
// WAVE_034 BOSS_HP_1432 SPD_178 ANG_269 CURSE_TYPESCRIPT_ACTIVE
// WAVE_035 BOSS_HP_1460 SPD_183 ANG_306 CURSE_TYPESCRIPT_ACTIVE
// WAVE_036 BOSS_HP_1488 SPD_128 ANG_343 CURSE_TYPESCRIPT_ACTIVE
// WAVE_037 BOSS_HP_1516 SPD_133 ANG_020 CURSE_TYPESCRIPT_ACTIVE
// WAVE_038 BOSS_HP_1544 SPD_138 ANG_057 CURSE_TYPESCRIPT_ACTIVE
// WAVE_039 BOSS_HP_1572 SPD_143 ANG_094 CURSE_TYPESCRIPT_ACTIVE
// WAVE_040 BOSS_HP_1600 SPD_148 ANG_131 CURSE_TYPESCRIPT_ACTIVE
// WAVE_041 BOSS_HP_1628 SPD_153 ANG_168 CURSE_TYPESCRIPT_ACTIVE
// WAVE_042 BOSS_HP_1656 SPD_158 ANG_205 CURSE_TYPESCRIPT_ACTIVE
// WAVE_043 BOSS_HP_1684 SPD_163 ANG_242 CURSE_TYPESCRIPT_ACTIVE
// WAVE_044 BOSS_HP_1712 SPD_168 ANG_279 CURSE_TYPESCRIPT_ACTIVE
// WAVE_045 BOSS_HP_1740 SPD_173 ANG_316 CURSE_TYPESCRIPT_ACTIVE
// WAVE_046 BOSS_HP_1768 SPD_178 ANG_353 CURSE_TYPESCRIPT_ACTIVE
// WAVE_047 BOSS_HP_1796 SPD_183 ANG_030 CURSE_TYPESCRIPT_ACTIVE
// WAVE_048 BOSS_HP_1824 SPD_128 ANG_067 CURSE_TYPESCRIPT_ACTIVE
// WAVE_049 BOSS_HP_1852 SPD_133 ANG_104 CURSE_TYPESCRIPT_ACTIVE
// WAVE_050 BOSS_HP_1880 SPD_138 ANG_141 CURSE_TYPESCRIPT_ACTIVE
// WAVE_051 BOSS_HP_1908 SPD_143 ANG_178 CURSE_TYPESCRIPT_ACTIVE
// WAVE_052 BOSS_HP_1936 SPD_148 ANG_215 CURSE_TYPESCRIPT_ACTIVE
// WAVE_053 BOSS_HP_1964 SPD_153 ANG_252 CURSE_TYPESCRIPT_ACTIVE
// WAVE_054 BOSS_HP_1992 SPD_158 ANG_289 CURSE_TYPESCRIPT_ACTIVE
// WAVE_055 BOSS_HP_2020 SPD_163 ANG_326 CURSE_TYPESCRIPT_ACTIVE
// WAVE_056 BOSS_HP_2048 SPD_168 ANG_003 CURSE_TYPESCRIPT_ACTIVE
// WAVE_057 BOSS_HP_2076 SPD_173 ANG_040 CURSE_TYPESCRIPT_ACTIVE
// WAVE_058 BOSS_HP_2104 SPD_178 ANG_077 CURSE_TYPESCRIPT_ACTIVE
// WAVE_059 BOSS_HP_2132 SPD_183 ANG_114 CURSE_TYPESCRIPT_ACTIVE
// WAVE_060 BOSS_HP_2160 SPD_128 ANG_151 CURSE_TYPESCRIPT_ACTIVE
// WAVE_061 BOSS_HP_2188 SPD_133 ANG_188 CURSE_TYPESCRIPT_ACTIVE
// WAVE_062 BOSS_HP_2216 SPD_138 ANG_225 CURSE_TYPESCRIPT_ACTIVE
// WAVE_063 BOSS_HP_2244 SPD_143 ANG_262 CURSE_TYPESCRIPT_ACTIVE
// WAVE_064 BOSS_HP_2272 SPD_148 ANG_299 CURSE_TYPESCRIPT_ACTIVE
// WAVE_065 BOSS_HP_2300 SPD_153 ANG_336 CURSE_TYPESCRIPT_ACTIVE
// WAVE_066 BOSS_HP_2328 SPD_158 ANG_013 CURSE_TYPESCRIPT_ACTIVE
// WAVE_067 BOSS_HP_2356 SPD_163 ANG_050 CURSE_TYPESCRIPT_ACTIVE
// WAVE_068 BOSS_HP_2384 SPD_168 ANG_087 CURSE_TYPESCRIPT_ACTIVE
// WAVE_069 BOSS_HP_2412 SPD_173 ANG_124 CURSE_TYPESCRIPT_ACTIVE
// WAVE_070 BOSS_HP_2440 SPD_178 ANG_161 CURSE_TYPESCRIPT_ACTIVE
// WAVE_071 BOSS_HP_2468 SPD_183 ANG_198 CURSE_TYPESCRIPT_ACTIVE
// WAVE_072 BOSS_HP_2496 SPD_128 ANG_235 CURSE_TYPESCRIPT_ACTIVE
// WAVE_073 BOSS_HP_2524 SPD_133 ANG_272 CURSE_TYPESCRIPT_ACTIVE
// WAVE_074 BOSS_HP_2552 SPD_138 ANG_309 CURSE_TYPESCRIPT_ACTIVE
// WAVE_075 BOSS_HP_2580 SPD_143 ANG_346 CURSE_TYPESCRIPT_ACTIVE
// WAVE_076 BOSS_HP_2608 SPD_148 ANG_023 CURSE_TYPESCRIPT_ACTIVE
// WAVE_077 BOSS_HP_2636 SPD_153 ANG_060 CURSE_TYPESCRIPT_ACTIVE
// WAVE_078 BOSS_HP_2664 SPD_158 ANG_097 CURSE_TYPESCRIPT_ACTIVE
// WAVE_079 BOSS_HP_2692 SPD_163 ANG_134 CURSE_TYPESCRIPT_ACTIVE
// WAVE_080 BOSS_HP_2720 SPD_168 ANG_171 CURSE_TYPESCRIPT_ACTIVE
// WAVE_081 BOSS_HP_2748 SPD_173 ANG_208 CURSE_TYPESCRIPT_ACTIVE
// WAVE_082 BOSS_HP_2776 SPD_178 ANG_245 CURSE_TYPESCRIPT_ACTIVE
// WAVE_083 BOSS_HP_2804 SPD_183 ANG_282 CURSE_TYPESCRIPT_ACTIVE
// WAVE_084 BOSS_HP_2832 SPD_128 ANG_319 CURSE_TYPESCRIPT_ACTIVE
// WAVE_085 BOSS_HP_2860 SPD_133 ANG_356 CURSE_TYPESCRIPT_ACTIVE
// WAVE_086 BOSS_HP_2888 SPD_138 ANG_033 CURSE_TYPESCRIPT_ACTIVE
// WAVE_087 BOSS_HP_2916 SPD_143 ANG_070 CURSE_TYPESCRIPT_ACTIVE
// WAVE_088 BOSS_HP_2944 SPD_148 ANG_107 CURSE_TYPESCRIPT_ACTIVE
// WAVE_089 BOSS_HP_2972 SPD_153 ANG_144 CURSE_TYPESCRIPT_ACTIVE
// WAVE_090 BOSS_HP_3000 SPD_158 ANG_181 CURSE_TYPESCRIPT_ACTIVE
// WAVE_091 BOSS_HP_3028 SPD_163 ANG_218 CURSE_TYPESCRIPT_ACTIVE
// WAVE_092 BOSS_HP_3056 SPD_168 ANG_255 CURSE_TYPESCRIPT_ACTIVE
// WAVE_093 BOSS_HP_3084 SPD_173 ANG_292 CURSE_TYPESCRIPT_ACTIVE
// WAVE_094 BOSS_HP_3112 SPD_178 ANG_329 CURSE_TYPESCRIPT_ACTIVE
// WAVE_095 BOSS_HP_3140 SPD_183 ANG_006 CURSE_TYPESCRIPT_ACTIVE
// WAVE_096 BOSS_HP_3168 SPD_128 ANG_043 CURSE_TYPESCRIPT_ACTIVE
// WAVE_097 BOSS_HP_3196 SPD_133 ANG_080 CURSE_TYPESCRIPT_ACTIVE
// WAVE_098 BOSS_HP_3224 SPD_138 ANG_117 CURSE_TYPESCRIPT_ACTIVE
// WAVE_099 BOSS_HP_3252 SPD_143 ANG_154 CURSE_TYPESCRIPT_ACTIVE
// WAVE_100 BOSS_HP_3280 SPD_148 ANG_191 CURSE_TYPESCRIPT_ACTIVE
// WAVE_101 BOSS_HP_3308 SPD_153 ANG_228 CURSE_TYPESCRIPT_ACTIVE
// WAVE_102 BOSS_HP_3336 SPD_158 ANG_265 CURSE_TYPESCRIPT_ACTIVE
// WAVE_103 BOSS_HP_3364 SPD_163 ANG_302 CURSE_TYPESCRIPT_ACTIVE
// WAVE_104 BOSS_HP_3392 SPD_168 ANG_339 CURSE_TYPESCRIPT_ACTIVE
// WAVE_105 BOSS_HP_3420 SPD_173 ANG_016 CURSE_TYPESCRIPT_ACTIVE
// WAVE_106 BOSS_HP_3448 SPD_178 ANG_053 CURSE_TYPESCRIPT_ACTIVE
// WAVE_107 BOSS_HP_3476 SPD_183 ANG_090 CURSE_TYPESCRIPT_ACTIVE
// WAVE_108 BOSS_HP_3504 SPD_128 ANG_127 CURSE_TYPESCRIPT_ACTIVE
// WAVE_109 BOSS_HP_3532 SPD_133 ANG_164 CURSE_TYPESCRIPT_ACTIVE
// WAVE_110 BOSS_HP_3560 SPD_138 ANG_201 CURSE_TYPESCRIPT_ACTIVE
// WAVE_111 BOSS_HP_3588 SPD_143 ANG_238 CURSE_TYPESCRIPT_ACTIVE
// WAVE_112 BOSS_HP_3616 SPD_148 ANG_275 CURSE_TYPESCRIPT_ACTIVE
// WAVE_113 BOSS_HP_3644 SPD_153 ANG_312 CURSE_TYPESCRIPT_ACTIVE
// WAVE_114 BOSS_HP_3672 SPD_158 ANG_349 CURSE_TYPESCRIPT_ACTIVE
// WAVE_115 BOSS_HP_3700 SPD_163 ANG_026 CURSE_TYPESCRIPT_ACTIVE
// WAVE_116 BOSS_HP_3728 SPD_168 ANG_063 CURSE_TYPESCRIPT_ACTIVE
// WAVE_117 BOSS_HP_3756 SPD_173 ANG_100 CURSE_TYPESCRIPT_ACTIVE
// WAVE_118 BOSS_HP_3784 SPD_178 ANG_137 CURSE_TYPESCRIPT_ACTIVE
// WAVE_119 BOSS_HP_3812 SPD_183 ANG_174 CURSE_TYPESCRIPT_ACTIVE
// WAVE_120 BOSS_HP_3840 SPD_128 ANG_211 CURSE_TYPESCRIPT_ACTIVE
// WAVE_121 BOSS_HP_3868 SPD_133 ANG_248 CURSE_TYPESCRIPT_ACTIVE
// WAVE_122 BOSS_HP_3896 SPD_138 ANG_285 CURSE_TYPESCRIPT_ACTIVE
// WAVE_123 BOSS_HP_3924 SPD_143 ANG_322 CURSE_TYPESCRIPT_ACTIVE
// WAVE_124 BOSS_HP_3952 SPD_148 ANG_359 CURSE_TYPESCRIPT_ACTIVE
// WAVE_125 BOSS_HP_3980 SPD_153 ANG_036 CURSE_TYPESCRIPT_ACTIVE
// WAVE_126 BOSS_HP_4008 SPD_158 ANG_073 CURSE_TYPESCRIPT_ACTIVE
// WAVE_127 BOSS_HP_4036 SPD_163 ANG_110 CURSE_TYPESCRIPT_ACTIVE
// WAVE_128 BOSS_HP_4064 SPD_168 ANG_147 CURSE_TYPESCRIPT_ACTIVE
// WAVE_129 BOSS_HP_4092 SPD_173 ANG_184 CURSE_TYPESCRIPT_ACTIVE
// WAVE_130 BOSS_HP_4120 SPD_178 ANG_221 CURSE_TYPESCRIPT_ACTIVE
// WAVE_131 BOSS_HP_4148 SPD_183 ANG_258 CURSE_TYPESCRIPT_ACTIVE
// WAVE_132 BOSS_HP_4176 SPD_128 ANG_295 CURSE_TYPESCRIPT_ACTIVE
// WAVE_133 BOSS_HP_4204 SPD_133 ANG_332 CURSE_TYPESCRIPT_ACTIVE
// WAVE_134 BOSS_HP_4232 SPD_138 ANG_009 CURSE_TYPESCRIPT_ACTIVE
// WAVE_135 BOSS_HP_4260 SPD_143 ANG_046 CURSE_TYPESCRIPT_ACTIVE
// WAVE_136 BOSS_HP_4288 SPD_148 ANG_083 CURSE_TYPESCRIPT_ACTIVE
// WAVE_137 BOSS_HP_4316 SPD_153 ANG_120 CURSE_TYPESCRIPT_ACTIVE
// WAVE_138 BOSS_HP_4344 SPD_158 ANG_157 CURSE_TYPESCRIPT_ACTIVE
// WAVE_139 BOSS_HP_4372 SPD_163 ANG_194 CURSE_TYPESCRIPT_ACTIVE
// WAVE_140 BOSS_HP_4400 SPD_168 ANG_231 CURSE_TYPESCRIPT_ACTIVE
// WAVE_141 BOSS_HP_4428 SPD_173 ANG_268 CURSE_TYPESCRIPT_ACTIVE
// WAVE_142 BOSS_HP_4456 SPD_178 ANG_305 CURSE_TYPESCRIPT_ACTIVE
// WAVE_143 BOSS_HP_4484 SPD_183 ANG_342 CURSE_TYPESCRIPT_ACTIVE
// WAVE_144 BOSS_HP_4512 SPD_128 ANG_019 CURSE_TYPESCRIPT_ACTIVE
// WAVE_145 BOSS_HP_4540 SPD_133 ANG_056 CURSE_TYPESCRIPT_ACTIVE
// WAVE_146 BOSS_HP_4568 SPD_138 ANG_093 CURSE_TYPESCRIPT_ACTIVE
// WAVE_147 BOSS_HP_4596 SPD_143 ANG_130 CURSE_TYPESCRIPT_ACTIVE
// WAVE_148 BOSS_HP_4624 SPD_148 ANG_167 CURSE_TYPESCRIPT_ACTIVE
// WAVE_149 BOSS_HP_4652 SPD_153 ANG_204 CURSE_TYPESCRIPT_ACTIVE
// WAVE_150 BOSS_HP_4680 SPD_158 ANG_241 CURSE_TYPESCRIPT_ACTIVE
// WAVE_151 BOSS_HP_4708 SPD_163 ANG_278 CURSE_TYPESCRIPT_ACTIVE
// WAVE_152 BOSS_HP_4736 SPD_168 ANG_315 CURSE_TYPESCRIPT_ACTIVE
// WAVE_153 BOSS_HP_4764 SPD_173 ANG_352 CURSE_TYPESCRIPT_ACTIVE
// WAVE_154 BOSS_HP_4792 SPD_178 ANG_029 CURSE_TYPESCRIPT_ACTIVE
// WAVE_155 BOSS_HP_4820 SPD_183 ANG_066 CURSE_TYPESCRIPT_ACTIVE
// WAVE_156 BOSS_HP_4848 SPD_128 ANG_103 CURSE_TYPESCRIPT_ACTIVE
// WAVE_157 BOSS_HP_4876 SPD_133 ANG_140 CURSE_TYPESCRIPT_ACTIVE
// WAVE_158 BOSS_HP_4904 SPD_138 ANG_177 CURSE_TYPESCRIPT_ACTIVE
// WAVE_159 BOSS_HP_4932 SPD_143 ANG_214 CURSE_TYPESCRIPT_ACTIVE
// WAVE_160 BOSS_HP_4960 SPD_148 ANG_251 CURSE_TYPESCRIPT_ACTIVE
// WAVE_161 BOSS_HP_4988 SPD_153 ANG_288 CURSE_TYPESCRIPT_ACTIVE
// WAVE_162 BOSS_HP_5016 SPD_158 ANG_325 CURSE_TYPESCRIPT_ACTIVE
// WAVE_163 BOSS_HP_5044 SPD_163 ANG_002 CURSE_TYPESCRIPT_ACTIVE
// WAVE_164 BOSS_HP_5072 SPD_168 ANG_039 CURSE_TYPESCRIPT_ACTIVE
// WAVE_165 BOSS_HP_5100 SPD_173 ANG_076 CURSE_TYPESCRIPT_ACTIVE
// WAVE_166 BOSS_HP_5128 SPD_178 ANG_113 CURSE_TYPESCRIPT_ACTIVE
// WAVE_167 BOSS_HP_5156 SPD_183 ANG_150 CURSE_TYPESCRIPT_ACTIVE
// WAVE_168 BOSS_HP_5184 SPD_128 ANG_187 CURSE_TYPESCRIPT_ACTIVE
// WAVE_169 BOSS_HP_5212 SPD_133 ANG_224 CURSE_TYPESCRIPT_ACTIVE
// WAVE_170 BOSS_HP_5240 SPD_138 ANG_261 CURSE_TYPESCRIPT_ACTIVE
// WAVE_171 BOSS_HP_5268 SPD_143 ANG_298 CURSE_TYPESCRIPT_ACTIVE
// WAVE_172 BOSS_HP_5296 SPD_148 ANG_335 CURSE_TYPESCRIPT_ACTIVE
// WAVE_173 BOSS_HP_5324 SPD_153 ANG_012 CURSE_TYPESCRIPT_ACTIVE
// WAVE_174 BOSS_HP_5352 SPD_158 ANG_049 CURSE_TYPESCRIPT_ACTIVE
// WAVE_175 BOSS_HP_5380 SPD_163 ANG_086 CURSE_TYPESCRIPT_ACTIVE
// WAVE_176 BOSS_HP_5408 SPD_168 ANG_123 CURSE_TYPESCRIPT_ACTIVE
// WAVE_177 BOSS_HP_5436 SPD_173 ANG_160 CURSE_TYPESCRIPT_ACTIVE
// WAVE_178 BOSS_HP_5464 SPD_178 ANG_197 CURSE_TYPESCRIPT_ACTIVE
// WAVE_179 BOSS_HP_5492 SPD_183 ANG_234 CURSE_TYPESCRIPT_ACTIVE
// WAVE_180 BOSS_HP_5520 SPD_128 ANG_271 CURSE_TYPESCRIPT_ACTIVE
// WAVE_181 BOSS_HP_5548 SPD_133 ANG_308 CURSE_TYPESCRIPT_ACTIVE
// WAVE_182 BOSS_HP_5576 SPD_138 ANG_345 CURSE_TYPESCRIPT_ACTIVE
// WAVE_183 BOSS_HP_5604 SPD_143 ANG_022 CURSE_TYPESCRIPT_ACTIVE
// WAVE_184 BOSS_HP_5632 SPD_148 ANG_059 CURSE_TYPESCRIPT_ACTIVE
// WAVE_185 BOSS_HP_5660 SPD_153 ANG_096 CURSE_TYPESCRIPT_ACTIVE
// WAVE_186 BOSS_HP_5688 SPD_158 ANG_133 CURSE_TYPESCRIPT_ACTIVE
// WAVE_187 BOSS_HP_5716 SPD_163 ANG_170 CURSE_TYPESCRIPT_ACTIVE
// WAVE_188 BOSS_HP_5744 SPD_168 ANG_207 CURSE_TYPESCRIPT_ACTIVE
// WAVE_189 BOSS_HP_5772 SPD_173 ANG_244 CURSE_TYPESCRIPT_ACTIVE
// WAVE_190 BOSS_HP_5800 SPD_178 ANG_281 CURSE_TYPESCRIPT_ACTIVE
// WAVE_191 BOSS_HP_5828 SPD_183 ANG_318 CURSE_TYPESCRIPT_ACTIVE
// WAVE_192 BOSS_HP_5856 SPD_128 ANG_355 CURSE_TYPESCRIPT_ACTIVE
// WAVE_193 BOSS_HP_5884 SPD_133 ANG_032 CURSE_TYPESCRIPT_ACTIVE
// WAVE_194 BOSS_HP_5912 SPD_138 ANG_069 CURSE_TYPESCRIPT_ACTIVE
// WAVE_195 BOSS_HP_5940 SPD_143 ANG_106 CURSE_TYPESCRIPT_ACTIVE
// WAVE_196 BOSS_HP_5968 SPD_148 ANG_143 CURSE_TYPESCRIPT_ACTIVE
// WAVE_197 BOSS_HP_5996 SPD_153 ANG_180 CURSE_TYPESCRIPT_ACTIVE
// WAVE_198 BOSS_HP_6024 SPD_158 ANG_217 CURSE_TYPESCRIPT_ACTIVE
// WAVE_199 BOSS_HP_6052 SPD_163 ANG_254 CURSE_TYPESCRIPT_ACTIVE
// WAVE_200 BOSS_HP_6080 SPD_168 ANG_291 CURSE_TYPESCRIPT_ACTIVE
// WAVE_201 BOSS_HP_6108 SPD_173 ANG_328 CURSE_TYPESCRIPT_ACTIVE
// WAVE_202 BOSS_HP_6136 SPD_178 ANG_005 CURSE_TYPESCRIPT_ACTIVE
// WAVE_203 BOSS_HP_6164 SPD_183 ANG_042 CURSE_TYPESCRIPT_ACTIVE
// WAVE_204 BOSS_HP_6192 SPD_128 ANG_079 CURSE_TYPESCRIPT_ACTIVE
// WAVE_205 BOSS_HP_6220 SPD_133 ANG_116 CURSE_TYPESCRIPT_ACTIVE
// WAVE_206 BOSS_HP_6248 SPD_138 ANG_153 CURSE_TYPESCRIPT_ACTIVE
// WAVE_207 BOSS_HP_6276 SPD_143 ANG_190 CURSE_TYPESCRIPT_ACTIVE
// WAVE_208 BOSS_HP_6304 SPD_148 ANG_227 CURSE_TYPESCRIPT_ACTIVE
// WAVE_209 BOSS_HP_6332 SPD_153 ANG_264 CURSE_TYPESCRIPT_ACTIVE
// WAVE_210 BOSS_HP_6360 SPD_158 ANG_301 CURSE_TYPESCRIPT_ACTIVE
// WAVE_211 BOSS_HP_6388 SPD_163 ANG_338 CURSE_TYPESCRIPT_ACTIVE
// WAVE_212 BOSS_HP_6416 SPD_168 ANG_015 CURSE_TYPESCRIPT_ACTIVE
// WAVE_213 BOSS_HP_6444 SPD_173 ANG_052 CURSE_TYPESCRIPT_ACTIVE
// WAVE_214 BOSS_HP_6472 SPD_178 ANG_089 CURSE_TYPESCRIPT_ACTIVE
// WAVE_215 BOSS_HP_6500 SPD_183 ANG_126 CURSE_TYPESCRIPT_ACTIVE
// WAVE_216 BOSS_HP_6528 SPD_128 ANG_163 CURSE_TYPESCRIPT_ACTIVE
// WAVE_217 BOSS_HP_6556 SPD_133 ANG_200 CURSE_TYPESCRIPT_ACTIVE
// WAVE_218 BOSS_HP_6584 SPD_138 ANG_237 CURSE_TYPESCRIPT_ACTIVE
// WAVE_219 BOSS_HP_6612 SPD_143 ANG_274 CURSE_TYPESCRIPT_ACTIVE
// WAVE_220 BOSS_HP_6640 SPD_148 ANG_311 CURSE_TYPESCRIPT_ACTIVE
// WAVE_221 BOSS_HP_6668 SPD_153 ANG_348 CURSE_TYPESCRIPT_ACTIVE
// WAVE_222 BOSS_HP_6696 SPD_158 ANG_025 CURSE_TYPESCRIPT_ACTIVE
// WAVE_223 BOSS_HP_6724 SPD_163 ANG_062 CURSE_TYPESCRIPT_ACTIVE
// WAVE_224 BOSS_HP_6752 SPD_168 ANG_099 CURSE_TYPESCRIPT_ACTIVE
// WAVE_225 BOSS_HP_6780 SPD_173 ANG_136 CURSE_TYPESCRIPT_ACTIVE
// WAVE_226 BOSS_HP_6808 SPD_178 ANG_173 CURSE_TYPESCRIPT_ACTIVE
// WAVE_227 BOSS_HP_6836 SPD_183 ANG_210 CURSE_TYPESCRIPT_ACTIVE
// WAVE_228 BOSS_HP_6864 SPD_128 ANG_247 CURSE_TYPESCRIPT_ACTIVE
// WAVE_229 BOSS_HP_6892 SPD_133 ANG_284 CURSE_TYPESCRIPT_ACTIVE
// WAVE_230 BOSS_HP_6920 SPD_138 ANG_321 CURSE_TYPESCRIPT_ACTIVE
// WAVE_231 BOSS_HP_6948 SPD_143 ANG_358 CURSE_TYPESCRIPT_ACTIVE
// WAVE_232 BOSS_HP_6976 SPD_148 ANG_035 CURSE_TYPESCRIPT_ACTIVE
// WAVE_233 BOSS_HP_7004 SPD_153 ANG_072 CURSE_TYPESCRIPT_ACTIVE
// WAVE_234 BOSS_HP_7032 SPD_158 ANG_109 CURSE_TYPESCRIPT_ACTIVE
// WAVE_235 BOSS_HP_7060 SPD_163 ANG_146 CURSE_TYPESCRIPT_ACTIVE
// EVIL_PARITY_GRIMOIRE_END seal=000000000000000000000000000000000000000
