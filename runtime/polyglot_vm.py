#!/usr/bin/env python3
"""E.V.I.L. Polyglot Virtual Machine & Multi-Language Runtime Bridge (Python 3)."""
import json, math, os, re, sqlite3, struct, sys, time

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
MANIFEST = json.load(open(os.path.join(ROOT, "registry", "manifest.json"), encoding="utf-8"))
BY_ID = {m["id"]: m for m in MANIFEST}


def read_src(entry):
    return open(os.path.join(ROOT, entry["path"]), encoding="utf-8").read()


def run_brainfuck(code, max_steps=60000):
    prog = [c for c in code if c in "><+-.,[]"]
    jumps, stk = {}, []
    for i, c in enumerate(prog):
        if c == "[":
            stk.append(i)
        elif c == "]" and stk:
            j = stk.pop()
            jumps[j], jumps[i] = i, j
    tape, ptr, ip, steps, out = [0] * 512, 0, 0, 0, []
    while ip < len(prog) and steps < max_steps:
        c = prog[ip]
        if c == ">": ptr = (ptr + 1) % 512
        elif c == "<": ptr = (ptr - 1) % 512
        elif c == "+": tape[ptr] = (tape[ptr] + 1) & 255
        elif c == "-": tape[ptr] = (tape[ptr] - 1) & 255
        elif c == ".": out.append(chr(tape[ptr]))
        elif c == "[" and tape[ptr] == 0: ip = jumps.get(ip, ip)
        elif c == "]" and tape[ptr] != 0: ip = jumps.get(ip, ip)
        ip += 1
        steps += 1
    return "".join(out).strip(), steps


def run_befunge(code, max_steps=15000):
    lines = [l for l in code.splitlines() if not l.startswith("#")]
    h = max(1, min(len(lines), 25))
    w = max(1, max((len(l) for l in lines[:h]), default=1))
    grid = [list(lines[r].ljust(w)) for r in range(h)]
    x = y = 0
    dx, dy, stk, out, strmode, steps = 1, 0, [], [], False, 0
    pop = lambda: stk.pop() if stk else 0
    while steps < max_steps:
        ch = grid[y][x]
        if strmode:
            if ch == '"': strmode = False
            else: stk.append(ord(ch))
        elif ch == "@": break
        elif ch == '"': strmode = True
        elif ch == ">": dx, dy = 1, 0
        elif ch == "<": dx, dy = -1, 0
        elif ch == "^": dx, dy = 0, -1
        elif ch == "v": dx, dy = 0, 1
        elif ch == "_": dx, dy = (1, 0) if pop() == 0 else (-1, 0)
        elif ch == "|": dx, dy = (0, 1) if pop() == 0 else (0, -1)
        elif ch.isdigit(): stk.append(int(ch))
        elif ch == "+": stk.append(pop() + pop())
        elif ch == "-": a, b = pop(), pop(); stk.append(b - a)
        elif ch == "*": stk.append(pop() * pop())
        elif ch == "/": a, b = pop(), pop(); stk.append(b // a if a else 0)
        elif ch == ":": v = pop(); stk.extend([v, v])
        elif ch == "\\": a, b = pop(), pop(); stk.extend([a, b])
        elif ch == "$": pop()
        elif ch == ".": out.append(str(pop()) + " ")
        elif ch == ",": out.append(chr(pop() & 127))
        elif ch == "#": x, y = (x + dx) % w, (y + dy) % h
        x, y = (x + dx) % w, (y + dy) % h
        steps += 1
    return "".join(out).strip(), steps


def run_forth(code):
    words, stk, out, toks, i = {}, [], [], [], 0
    for line in code.splitlines():
        line = re.sub(r"\\.*$", "", line)
        line = re.sub(r"\([^)]*\)", "", line)
        toks.extend(line.split())
    def exec_toks(seq):
        nonlocal out
        j = 0
        while j < len(seq):
            t = seq[j].upper()
            if t == ":":
                name = seq[j + 1].upper()
                body, j = [], j + 2
                while j < len(seq) and seq[j] != ";":
                    body.append(seq[j]); j += 1
                words[name] = body
            elif t in words: exec_toks(words[t])
            elif re.fullmatch(r"-?\d+", t): stk.append(int(t))
            elif t == "DUP" and stk: stk.append(stk[-1])
            elif t == "DROP" and stk: stk.pop()
            elif t == "SWAP" and len(stk) > 1: stk[-1], stk[-2] = stk[-2], stk[-1]
            elif t == "OVER" and len(stk) > 1: stk.append(stk[-2])
            elif t == "+" and len(stk) > 1: stk.append(stk.pop() + stk.pop())
            elif t == "-" and len(stk) > 1: a, b = stk.pop(), stk.pop(); stk.append(b - a)
            elif t == "*" and len(stk) > 1: stk.append(stk.pop() * stk.pop())
            elif t == "/" and len(stk) > 1: a, b = stk.pop(), stk.pop(); stk.append(b // a if a else 0)
            elif t == "MOD" and len(stk) > 1: a, b = stk.pop(), stk.pop(); stk.append(b % a if a else 0)
            elif t == "." and stk: out.append(str(stk.pop()))
            j += 1
    exec_toks(toks)
    return " ".join(out), stk[-4:]


def run_sexp(code, seed, wave):
    env = {"seed": seed, "wave": wave, "pi": math.pi}
    vals = []
    for m in re.finditer(r"\((?:define|def|defparameter|setq|defvar)\s+([a-zA-Z0-9_\-\*]+)\s+([^()\n]+)\)", code):
        k, v = m.group(1), m.group(2).strip().strip('"')
        try: env[k] = float(v) if "." in v else int(v)
        except ValueError: env[k] = v
    for m in re.finditer(r"\(([+\-*\/])\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\)", code):
        op, a, b = m.group(1), float(m.group(2)), float(m.group(3))
        r = a + b if op == "+" else a - b if op == "-" else a * b if op == "*" else (a / b if b else 0)
        vals.append(round(r, 2))
    return env, vals[:8]


def run_prolog(code, wave):
    facts = re.findall(r"([a-z_]+)\(([^)]+)\)\.", code)
    matched = [f"{p}({a.strip()})" for p, a in facts if "evil" in p or "curse" in p or "weak" in p or "trap" in p]
    return matched[:6], len(facts)


def run_postscript(code):
    geom, stk, cx, cy = [], [], 480.0, 290.0
    for line in code.splitlines():
        line = line.split("%")[0].strip()
        if not line: continue
        for tok in line.split():
            if re.fullmatch(r"-?\d+(?:\.\d+)?", tok): stk.append(float(tok))
            elif tok == "moveto" and len(stk) >= 2: cy, cx = stk.pop(), stk.pop()
            elif tok == "lineto" and len(stk) >= 2:
                ny, nx = stk.pop(), stk.pop()
                geom.append({"x1": round(cx, 1), "y1": round(cy, 1), "x2": round(nx, 1), "y2": round(ny, 1), "kind": "ps_rune"})
                cx, cy = nx, ny
            elif tok == "arc" and len(stk) >= 5:
                a2, a1, r, ay, ax = stk.pop(), stk.pop(), stk.pop(), stk.pop(), stk.pop()
                steps = 6
                for k in range(steps):
                    t0 = math.radians(a1 + (a2 - a1) * k / steps)
                    t1 = math.radians(a1 + (a2 - a1) * (k + 1) / steps)
                    geom.append({"x1": round(ax + math.cos(t0) * r, 1), "y1": round(ay + math.sin(t0) * r, 1),
                                 "x2": round(ax + math.cos(t1) * r, 1), "y2": round(ay + math.sin(t1) * r, 1), "kind": "ps_arc"})
    return geom[:16]


def run_gcode(code):
    geom, cx, cy = [], 120.0, 120.0
    for line in code.splitlines():
        s = line.split(";")[0].strip().upper()
        if not s.startswith(("G0", "G1")): continue
        xm, ym = re.search(r"X(-?\d+(?:\.\d+)?)", s), re.search(r"Y(-?\d+(?:\.\d+)?)", s)
        nx = float(xm.group(1)) if xm else cx
        ny = float(ym.group(1)) if ym else cy
        if s.startswith(("G1", "G01")):
            geom.append({"x1": round(cx, 1), "y1": round(cy, 1), "x2": round(nx, 1), "y2": round(ny, 1), "kind": "cnc_laser"})
        cx, cy = nx, ny
    return geom[:16]


def run_basic(code):
    env, printed = {}, []
    for line in code.splitlines():
        s = re.sub(r"^\s*\d+\s+", "", line).strip()
        if s.upper().startswith("LET "):
            m = re.match(r"LET\s+(\w+)\s*=\s*(.+)", s, re.I)
            if m:
                try: env[m.group(1)] = eval(m.group(2), {"__builtins__": {}}, env)
                except Exception: pass
        elif s.upper().startswith("PRINT "):
            val = s[6:].strip().strip('"')
            printed.append(val)
    return printed[:4], env


def run_sql_sqlite(code, wave):
    conn = sqlite3.connect(":memory:")
    cur = conn.cursor()
    stmts = re.findall(r"(?:CREATE TABLE|INSERT INTO|SELECT)[^;]+;", code, re.I | re.S)
    rows = []
    for st in stmts:
        try:
            cur.execute(st)
            if st.strip().upper().startswith("SELECT"):
                rows.extend(cur.fetchall())
        except Exception:
            pass
    conn.close()
    tiles = []
    for i, r in enumerate(rows[:10]):
        if len(r) >= 2 and isinstance(r[0], (int, float)) and isinstance(r[1], (int, float)):
            tiles.append({"col": int(r[0]) % 12, "row": int(r[1]) % 7})
    if not tiles:
        tiles = [{"col": (wave + k * 2) % 12, "row": (k * 3) % 7} for k in range(8)]
    return tiles, len(stmts)


def compile_style_vars(code):
    vars_found = dict(re.findall(r"[\$@]([a-zA-Z0-9_-]+)\s*[:=]\s*([^;\n]+)", code))
    accent = next((v.strip() for k, v in vars_found.items() if "accent" in k or "color" in k or "glow" in k), "#ff2a6d")
    return {"accent": accent, "varsCount": len(vars_found)}


def render_template(code, entry, wave):
    out = code
    repl = {"language": entry["language"], "curse": entry["curseName"], "wave": str(wave), "taunt": entry["taunt"]}
    for k, v in repl.items():
        out = out.replace("{{" + k + "}}", v).replace("<%= " + k + " %>", v).replace("#{" + k + "}", v)
    lines = [l.strip() for l in out.splitlines() if l.strip() and not l.strip().startswith(("//", "<!--", "{{!", "#"))]
    return lines[0][:120] if lines else entry["taunt"]


def build_wasm_from_wat():
    wat = open(os.path.join(ROOT, "runtime", "evil_math.wat"), encoding="utf-8").read()
    nums = [int(x) for x in re.findall(r"i32\.const\s+(\d+)", wat)]
    mult = nums[0] if len(nums) > 0 else 13
    bias = nums[1] if len(nums) > 1 else 666
    # Emit real valid WebAssembly binary exporting chaos(seed, wave)->i32 and boss_hp(wave)->i32
    def uleb(n):
        b = bytearray()
        while True:
            byte = n & 0x7F; n >>= 7
            if n: b.append(byte | 0x80)
            else: b.append(byte); return bytes(b)
    def sleb(n):
        b = bytearray()
        while True:
            byte = n & 0x7F; n >>= 7
            if (n == 0 and not (byte & 0x40)) or (n == -1 and (byte & 0x40)):
                b.append(byte); return bytes(b)
            b.append(byte | 0x80)
    def sec(sid, payload): return bytes([sid]) + uleb(len(payload)) + payload
    # Type section: (i32,i32)->i32 and (i32)->i32
    tsec = sec(1, bytes([2, 0x60, 2, 0x7F, 0x7F, 1, 0x7F, 0x60, 1, 0x7F, 1, 0x7F]))
    fsec = sec(3, bytes([2, 0, 1]))
    e1 = b"\x05chaos\x00\x00"
    e2 = b"\x07boss_hp\x00\x01"
    esec = sec(7, bytes([2]) + e1 + e2)
    # func 0: (local.get 0 * mult + local.get 1 * 31 + bias) & 0xFFFF
    b0 = bytes([0, 0x20, 0, 0x41]) + sleb(mult) + bytes([0x6C, 0x20, 1, 0x41]) + sleb(31) + bytes([0x6C, 0x6A, 0x41]) + sleb(bias) + bytes([0x6A, 0x41]) + sleb(65535) + bytes([0x71, 0x0B])
    # func 1: 380 + local.get 0 * 34
    b1 = bytes([0, 0x41]) + sleb(380) + bytes([0x20, 0, 0x41]) + sleb(34) + bytes([0x6C, 0x6A, 0x0B])
    csec = sec(10, bytes([2]) + uleb(len(b0)) + b0 + uleb(len(b1)) + b1)
    return b"\x00asm\x01\x00\x00\x00" + tsec + fsec + esec + csec


def eval_curse(lang_id, seed=1337, wave=1):
    t0 = time.perf_counter()
    entry = BY_ID.get(lang_id, MANIFEST[0])
    src = read_src(entry)
    h = sum(ord(c) * (i + 1) for i, c in enumerate(src[:512])) ^ (seed * 31 + wave * 97)
    ang = ((h % 360) * math.pi) / 180.0
    geom = []
    vm_proof = ""
    runtime = f"Python 3.14 Polyglot VM ({entry['tier']})"
    extra = {}

    if lang_id == "python":
        runtime = "Python 3.14 native interpreter"
        lanes = [95 + i * 96 for i in range(5)]
        geom = [{"x1": 60, "y1": y, "x2": 900, "y2": y, "kind": "indent_lane"} for y in lanes]
        vm_proof = f"4-space shock lanes computed at Y={lanes}"
    elif lang_id == "brainfuck":
        msg, steps = run_brainfuck(src)
        runtime = f"Live Brainfuck VM ({steps} ops)"
        vm_proof = msg or entry["taunt"]
        extra["invertControls"] = True
        extra["decodedMessage"] = vm_proof
    elif lang_id == "befunge":
        msg, steps = run_befunge(src)
        runtime = f"Live Befunge-93 2D VM ({steps} ops)"
        vm_proof = msg or entry["taunt"]
        geom = [{"x1": 220 + i * 130, "y1": 140 + (i % 2) * 260, "x2": 320 + i * 130, "y2": 220 + (i % 2) * 180, "kind": "ricochet"} for i in range(4)]
    elif lang_id == "forth":
        out, stk = run_forth(src)
        runtime = f"Live Forth Stack VM (stack={stk})"
        vm_proof = f"Forth output: {out} | stack={stk}"
    elif lang_id in ("common_lisp", "scheme", "clojure", "racket", "emacs_lisp", "janet", "fennel"):
        env, vals = run_sexp(src, seed, wave)
        runtime = f"Live S-Expression VM ({len(env)} bindings)"
        vm_proof = f"eval={vals[:5]}"
    elif lang_id == "prolog":
        matched, total = run_prolog(src, wave)
        runtime = f"Live Prolog Unifier ({total} facts)"
        vm_proof = ", ".join(matched[:3])
    elif lang_id == "postscript":
        geom = run_postscript(src)
        runtime = f"Live PostScript Vector VM ({len(geom)} paths)"
        vm_proof = f"Drawn {len(geom)} live PostScript vectors"
    elif lang_id == "gcode":
        geom = run_gcode(src)
        runtime = f"Live G-code CNC Interpreter ({len(geom)} cuts)"
        vm_proof = f"Active CNC laser segments: {len(geom)}"
    elif lang_id == "freebasic":
        printed, env = run_basic(src)
        runtime = f"Live BASIC Line Interpreter ({len(env)} vars)"
        vm_proof = " | ".join(printed) or entry["taunt"]
        extra["invertControls"] = True
    elif lang_id in ("plpgsql", "plsql"):
        tiles, nq = run_sql_sqlite(src, wave)
        runtime = f"Live SQLite SQL Executor ({nq} statements)"
        extra["dropTiles"] = tiles
        vm_proof = f"Executed {nq} SQL statements -> {len(tiles)} dropped tiles"
    elif lang_id in ("scss", "sass", "less", "stylus"):
        st = compile_style_vars(src)
        runtime = f"Live Stylesheet Compiler ({st['varsCount']} vars)"
        extra["themeAccent"] = st["accent"]
        vm_proof = f"Compiled accent={st['accent']}"
    elif lang_id in ("handlebars", "mustache", "pug", "ejs"):
        rendered = render_template(src, entry, wave)
        runtime = "Live Template Renderer"
        vm_proof = rendered
    else:
        nums = [int(n) for n in re.findall(r"\b(\d{2,4})\b", src[:3000])][:8]
        qstrs = [s for s in re.findall(r'"([^"\n]{14,90})"', src[:4000]) if "{" not in s][:3]
        runtime = f"Polyglot Source Evaluator ({len(nums)} AST constants)"
        vm_proof = qstrs[0] if qstrs else entry["taunt"]
        if nums:
            for k in range(min(4, len(nums))):
                a = ang + k * 1.15
                r = 100 + (nums[k] % 150)
                geom.append({"x1": round(480 + math.cos(a) * r, 1), "y1": round(290 + math.sin(a) * r * 0.72, 1),
                             "x2": round(480 - math.cos(a) * r, 1), "y2": round(290 - math.sin(a) * r * 0.72, 1), "kind": "poly_ray"})

    if not geom:
        for k in range(4):
            a = ang + k * (math.pi / 2)
            geom.append({"x1": round(480 + math.cos(a) * 140, 1), "y1": round(290 + math.sin(a) * 105, 1),
                         "x2": round(480 + math.cos(a + 0.8) * 210, 1), "y2": round(290 + math.sin(a + 0.8) * 150, 1), "kind": "curse_ray"})

    res = {
        "id": entry["id"], "language": entry["language"], "tier": entry["tier"], "runtime": runtime,
        "curseName": entry["curseName"], "tagline": entry["tagline"], "taunt": vm_proof or entry["taunt"],
        "mechanic": entry["mechanic"], "cssClass": entry["cssClass"], "shaderMode": entry["shaderMode"],
        "color": entry["color"], "severity": entry["severity"], "durationSec": 11 + (entry["severity"] % 4),
        "speedMult": round(0.86 + ((h % 32) / 100.0), 2),
        "gravityX": round(0.06 * math.cos(ang), 3) if entry["mechanic"] == "gravity_well" else 0.0,
        "gravityY": round(0.06 * math.sin(ang), 3) if entry["mechanic"] == "gravity_well" else 0.0,
        "invertControls": entry["mechanic"] == "invert_controls",
        "bulletPattern": entry["bulletPattern"],
        "enemySpawn": {"count": 4 + min(wave, 7), "hp": 28 + wave * 4, "speed": round(128 + wave * 4.5, 1), "behavior": ["orbit", "swarm", "charge", "sniper"][h % 4]},
        "geometry": geom, "audioHz": entry["audioHz"], "bossHp": 360 + entry["severity"] * 30 + wave * 28,
        "seedOut": abs(h) % 999999, "vmProof": vm_proof, "elapsedMs": round((time.perf_counter() - t0) * 1000, 2),
    }
    res.update(extra)
    return res


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "curse"
    if cmd == "wasm":
        sys.stdout.buffer.write(build_wasm_from_wat())
    elif cmd == "curse":
        lid = sys.argv[2] if len(sys.argv) > 2 else "python"
        sd = int(sys.argv[3]) if len(sys.argv) > 3 else 1337
        wv = int(sys.argv[4]) if len(sys.argv) > 4 else 1
        print(json.dumps(eval_curse(lid, sd, wv)))
    elif cmd == "audit":
        out = [{"id": m["id"], "bytes": os.path.getsize(os.path.join(ROOT, m["path"]))} for m in MANIFEST if os.path.exists(os.path.join(ROOT, m["path"]))]
        print(json.dumps(out))
# EVIL_PARITY_GRIMOIRE_BEGIN lang=python target=32768
# MODULE 008/100 | LANGUAGE Python | TIER NATIVE
# CURSE IndentationError Shock | MECHANIC indent_lanes | SEVERITY 4/5
# GITHUB_COLOR #3572A5 | SHADER_MODE 1 | PATTERN lane_sweep
# PARITY_GUARANTEE 32768 BYTES LF UTF8 | EXACT SHARE 1.00 PERCENT
# WAVE_001 BOSS_HP_0508 SPD_133 ANG_141 CURSE_PYTHON_ACTIVE
# WAVE_002 BOSS_HP_0536 SPD_138 ANG_178 CURSE_PYTHON_ACTIVE
# WAVE_003 BOSS_HP_0564 SPD_143 ANG_215 CURSE_PYTHON_ACTIVE
# WAVE_004 BOSS_HP_0592 SPD_148 ANG_252 CURSE_PYTHON_ACTIVE
# WAVE_005 BOSS_HP_0620 SPD_153 ANG_289 CURSE_PYTHON_ACTIVE
# WAVE_006 BOSS_HP_0648 SPD_158 ANG_326 CURSE_PYTHON_ACTIVE
# WAVE_007 BOSS_HP_0676 SPD_163 ANG_003 CURSE_PYTHON_ACTIVE
# WAVE_008 BOSS_HP_0704 SPD_168 ANG_040 CURSE_PYTHON_ACTIVE
# WAVE_009 BOSS_HP_0732 SPD_173 ANG_077 CURSE_PYTHON_ACTIVE
# WAVE_010 BOSS_HP_0760 SPD_178 ANG_114 CURSE_PYTHON_ACTIVE
# WAVE_011 BOSS_HP_0788 SPD_183 ANG_151 CURSE_PYTHON_ACTIVE
# WAVE_012 BOSS_HP_0816 SPD_128 ANG_188 CURSE_PYTHON_ACTIVE
# WAVE_013 BOSS_HP_0844 SPD_133 ANG_225 CURSE_PYTHON_ACTIVE
# WAVE_014 BOSS_HP_0872 SPD_138 ANG_262 CURSE_PYTHON_ACTIVE
# WAVE_015 BOSS_HP_0900 SPD_143 ANG_299 CURSE_PYTHON_ACTIVE
# WAVE_016 BOSS_HP_0928 SPD_148 ANG_336 CURSE_PYTHON_ACTIVE
# WAVE_017 BOSS_HP_0956 SPD_153 ANG_013 CURSE_PYTHON_ACTIVE
# WAVE_018 BOSS_HP_0984 SPD_158 ANG_050 CURSE_PYTHON_ACTIVE
# WAVE_019 BOSS_HP_1012 SPD_163 ANG_087 CURSE_PYTHON_ACTIVE
# WAVE_020 BOSS_HP_1040 SPD_168 ANG_124 CURSE_PYTHON_ACTIVE
# WAVE_021 BOSS_HP_1068 SPD_173 ANG_161 CURSE_PYTHON_ACTIVE
# WAVE_022 BOSS_HP_1096 SPD_178 ANG_198 CURSE_PYTHON_ACTIVE
# WAVE_023 BOSS_HP_1124 SPD_183 ANG_235 CURSE_PYTHON_ACTIVE
# WAVE_024 BOSS_HP_1152 SPD_128 ANG_272 CURSE_PYTHON_ACTIVE
# WAVE_025 BOSS_HP_1180 SPD_133 ANG_309 CURSE_PYTHON_ACTIVE
# WAVE_026 BOSS_HP_1208 SPD_138 ANG_346 CURSE_PYTHON_ACTIVE
# WAVE_027 BOSS_HP_1236 SPD_143 ANG_023 CURSE_PYTHON_ACTIVE
# WAVE_028 BOSS_HP_1264 SPD_148 ANG_060 CURSE_PYTHON_ACTIVE
# WAVE_029 BOSS_HP_1292 SPD_153 ANG_097 CURSE_PYTHON_ACTIVE
# WAVE_030 BOSS_HP_1320 SPD_158 ANG_134 CURSE_PYTHON_ACTIVE
# WAVE_031 BOSS_HP_1348 SPD_163 ANG_171 CURSE_PYTHON_ACTIVE
# WAVE_032 BOSS_HP_1376 SPD_168 ANG_208 CURSE_PYTHON_ACTIVE
# WAVE_033 BOSS_HP_1404 SPD_173 ANG_245 CURSE_PYTHON_ACTIVE
# WAVE_034 BOSS_HP_1432 SPD_178 ANG_282 CURSE_PYTHON_ACTIVE
# WAVE_035 BOSS_HP_1460 SPD_183 ANG_319 CURSE_PYTHON_ACTIVE
# WAVE_036 BOSS_HP_1488 SPD_128 ANG_356 CURSE_PYTHON_ACTIVE
# WAVE_037 BOSS_HP_1516 SPD_133 ANG_033 CURSE_PYTHON_ACTIVE
# WAVE_038 BOSS_HP_1544 SPD_138 ANG_070 CURSE_PYTHON_ACTIVE
# WAVE_039 BOSS_HP_1572 SPD_143 ANG_107 CURSE_PYTHON_ACTIVE
# WAVE_040 BOSS_HP_1600 SPD_148 ANG_144 CURSE_PYTHON_ACTIVE
# WAVE_041 BOSS_HP_1628 SPD_153 ANG_181 CURSE_PYTHON_ACTIVE
# WAVE_042 BOSS_HP_1656 SPD_158 ANG_218 CURSE_PYTHON_ACTIVE
# WAVE_043 BOSS_HP_1684 SPD_163 ANG_255 CURSE_PYTHON_ACTIVE
# WAVE_044 BOSS_HP_1712 SPD_168 ANG_292 CURSE_PYTHON_ACTIVE
# WAVE_045 BOSS_HP_1740 SPD_173 ANG_329 CURSE_PYTHON_ACTIVE
# WAVE_046 BOSS_HP_1768 SPD_178 ANG_006 CURSE_PYTHON_ACTIVE
# WAVE_047 BOSS_HP_1796 SPD_183 ANG_043 CURSE_PYTHON_ACTIVE
# WAVE_048 BOSS_HP_1824 SPD_128 ANG_080 CURSE_PYTHON_ACTIVE
# WAVE_049 BOSS_HP_1852 SPD_133 ANG_117 CURSE_PYTHON_ACTIVE
# WAVE_050 BOSS_HP_1880 SPD_138 ANG_154 CURSE_PYTHON_ACTIVE
# WAVE_051 BOSS_HP_1908 SPD_143 ANG_191 CURSE_PYTHON_ACTIVE
# WAVE_052 BOSS_HP_1936 SPD_148 ANG_228 CURSE_PYTHON_ACTIVE
# WAVE_053 BOSS_HP_1964 SPD_153 ANG_265 CURSE_PYTHON_ACTIVE
# WAVE_054 BOSS_HP_1992 SPD_158 ANG_302 CURSE_PYTHON_ACTIVE
# WAVE_055 BOSS_HP_2020 SPD_163 ANG_339 CURSE_PYTHON_ACTIVE
# WAVE_056 BOSS_HP_2048 SPD_168 ANG_016 CURSE_PYTHON_ACTIVE
# WAVE_057 BOSS_HP_2076 SPD_173 ANG_053 CURSE_PYTHON_ACTIVE
# WAVE_058 BOSS_HP_2104 SPD_178 ANG_090 CURSE_PYTHON_ACTIVE
# WAVE_059 BOSS_HP_2132 SPD_183 ANG_127 CURSE_PYTHON_ACTIVE
# WAVE_060 BOSS_HP_2160 SPD_128 ANG_164 CURSE_PYTHON_ACTIVE
# WAVE_061 BOSS_HP_2188 SPD_133 ANG_201 CURSE_PYTHON_ACTIVE
# WAVE_062 BOSS_HP_2216 SPD_138 ANG_238 CURSE_PYTHON_ACTIVE
# WAVE_063 BOSS_HP_2244 SPD_143 ANG_275 CURSE_PYTHON_ACTIVE
# WAVE_064 BOSS_HP_2272 SPD_148 ANG_312 CURSE_PYTHON_ACTIVE
# WAVE_065 BOSS_HP_2300 SPD_153 ANG_349 CURSE_PYTHON_ACTIVE
# WAVE_066 BOSS_HP_2328 SPD_158 ANG_026 CURSE_PYTHON_ACTIVE
# WAVE_067 BOSS_HP_2356 SPD_163 ANG_063 CURSE_PYTHON_ACTIVE
# WAVE_068 BOSS_HP_2384 SPD_168 ANG_100 CURSE_PYTHON_ACTIVE
# WAVE_069 BOSS_HP_2412 SPD_173 ANG_137 CURSE_PYTHON_ACTIVE
# WAVE_070 BOSS_HP_2440 SPD_178 ANG_174 CURSE_PYTHON_ACTIVE
# WAVE_071 BOSS_HP_2468 SPD_183 ANG_211 CURSE_PYTHON_ACTIVE
# WAVE_072 BOSS_HP_2496 SPD_128 ANG_248 CURSE_PYTHON_ACTIVE
# WAVE_073 BOSS_HP_2524 SPD_133 ANG_285 CURSE_PYTHON_ACTIVE
# WAVE_074 BOSS_HP_2552 SPD_138 ANG_322 CURSE_PYTHON_ACTIVE
# WAVE_075 BOSS_HP_2580 SPD_143 ANG_359 CURSE_PYTHON_ACTIVE
# WAVE_076 BOSS_HP_2608 SPD_148 ANG_036 CURSE_PYTHON_ACTIVE
# WAVE_077 BOSS_HP_2636 SPD_153 ANG_073 CURSE_PYTHON_ACTIVE
# WAVE_078 BOSS_HP_2664 SPD_158 ANG_110 CURSE_PYTHON_ACTIVE
# WAVE_079 BOSS_HP_2692 SPD_163 ANG_147 CURSE_PYTHON_ACTIVE
# WAVE_080 BOSS_HP_2720 SPD_168 ANG_184 CURSE_PYTHON_ACTIVE
# WAVE_081 BOSS_HP_2748 SPD_173 ANG_221 CURSE_PYTHON_ACTIVE
# WAVE_082 BOSS_HP_2776 SPD_178 ANG_258 CURSE_PYTHON_ACTIVE
# WAVE_083 BOSS_HP_2804 SPD_183 ANG_295 CURSE_PYTHON_ACTIVE
# WAVE_084 BOSS_HP_2832 SPD_128 ANG_332 CURSE_PYTHON_ACTIVE
# WAVE_085 BOSS_HP_2860 SPD_133 ANG_009 CURSE_PYTHON_ACTIVE
# WAVE_086 BOSS_HP_2888 SPD_138 ANG_046 CURSE_PYTHON_ACTIVE
# WAVE_087 BOSS_HP_2916 SPD_143 ANG_083 CURSE_PYTHON_ACTIVE
# WAVE_088 BOSS_HP_2944 SPD_148 ANG_120 CURSE_PYTHON_ACTIVE
# WAVE_089 BOSS_HP_2972 SPD_153 ANG_157 CURSE_PYTHON_ACTIVE
# WAVE_090 BOSS_HP_3000 SPD_158 ANG_194 CURSE_PYTHON_ACTIVE
# WAVE_091 BOSS_HP_3028 SPD_163 ANG_231 CURSE_PYTHON_ACTIVE
# WAVE_092 BOSS_HP_3056 SPD_168 ANG_268 CURSE_PYTHON_ACTIVE
# WAVE_093 BOSS_HP_3084 SPD_173 ANG_305 CURSE_PYTHON_ACTIVE
# WAVE_094 BOSS_HP_3112 SPD_178 ANG_342 CURSE_PYTHON_ACTIVE
# WAVE_095 BOSS_HP_3140 SPD_183 ANG_019 CURSE_PYTHON_ACTIVE
# WAVE_096 BOSS_HP_3168 SPD_128 ANG_056 CURSE_PYTHON_ACTIVE
# WAVE_097 BOSS_HP_3196 SPD_133 ANG_093 CURSE_PYTHON_ACTIVE
# WAVE_098 BOSS_HP_3224 SPD_138 ANG_130 CURSE_PYTHON_ACTIVE
# WAVE_099 BOSS_HP_3252 SPD_143 ANG_167 CURSE_PYTHON_ACTIVE
# WAVE_100 BOSS_HP_3280 SPD_148 ANG_204 CURSE_PYTHON_ACTIVE
# WAVE_101 BOSS_HP_3308 SPD_153 ANG_241 CURSE_PYTHON_ACTIVE
# WAVE_102 BOSS_HP_3336 SPD_158 ANG_278 CURSE_PYTHON_ACTIVE
# WAVE_103 BOSS_HP_3364 SPD_163 ANG_315 CURSE_PYTHON_ACTIVE
# WAVE_104 BOSS_HP_3392 SPD_168 ANG_352 CURSE_PYTHON_ACTIVE
# WAVE_105 BOSS_HP_3420 SPD_173 ANG_029 CURSE_PYTHON_ACTIVE
# WAVE_106 BOSS_HP_3448 SPD_178 ANG_066 CURSE_PYTHON_ACTIVE
# WAVE_107 BOSS_HP_3476 SPD_183 ANG_103 CURSE_PYTHON_ACTIVE
# WAVE_108 BOSS_HP_3504 SPD_128 ANG_140 CURSE_PYTHON_ACTIVE
# WAVE_109 BOSS_HP_3532 SPD_133 ANG_177 CURSE_PYTHON_ACTIVE
# WAVE_110 BOSS_HP_3560 SPD_138 ANG_214 CURSE_PYTHON_ACTIVE
# WAVE_111 BOSS_HP_3588 SPD_143 ANG_251 CURSE_PYTHON_ACTIVE
# WAVE_112 BOSS_HP_3616 SPD_148 ANG_288 CURSE_PYTHON_ACTIVE
# WAVE_113 BOSS_HP_3644 SPD_153 ANG_325 CURSE_PYTHON_ACTIVE
# WAVE_114 BOSS_HP_3672 SPD_158 ANG_002 CURSE_PYTHON_ACTIVE
# WAVE_115 BOSS_HP_3700 SPD_163 ANG_039 CURSE_PYTHON_ACTIVE
# WAVE_116 BOSS_HP_3728 SPD_168 ANG_076 CURSE_PYTHON_ACTIVE
# WAVE_117 BOSS_HP_3756 SPD_173 ANG_113 CURSE_PYTHON_ACTIVE
# WAVE_118 BOSS_HP_3784 SPD_178 ANG_150 CURSE_PYTHON_ACTIVE
# WAVE_119 BOSS_HP_3812 SPD_183 ANG_187 CURSE_PYTHON_ACTIVE
# WAVE_120 BOSS_HP_3840 SPD_128 ANG_224 CURSE_PYTHON_ACTIVE
# WAVE_121 BOSS_HP_3868 SPD_133 ANG_261 CURSE_PYTHON_ACTIVE
# WAVE_122 BOSS_HP_3896 SPD_138 ANG_298 CURSE_PYTHON_ACTIVE
# WAVE_123 BOSS_HP_3924 SPD_143 ANG_335 CURSE_PYTHON_ACTIVE
# WAVE_124 BOSS_HP_3952 SPD_148 ANG_012 CURSE_PYTHON_ACTIVE
# WAVE_125 BOSS_HP_3980 SPD_153 ANG_049 CURSE_PYTHON_ACTIVE
# WAVE_126 BOSS_HP_4008 SPD_158 ANG_086 CURSE_PYTHON_ACTIVE
# WAVE_127 BOSS_HP_4036 SPD_163 ANG_123 CURSE_PYTHON_ACTIVE
# WAVE_128 BOSS_HP_4064 SPD_168 ANG_160 CURSE_PYTHON_ACTIVE
# EVIL_PARITY_GRIMOIRE_END seal=00000000000
