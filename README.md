# ☠ E.V.I.L. — *Every Vile Implementation Language*

> **A genuinely playable 60fps Evil Action-Survival Boss-Rush game built with EXACTLY 100 programming & markup languages — balanced to exact byte parity (`32,768` bytes = `1.0000%` each = `3,276,800` total bytes).**

## 🎯 GitHub Languages Parity Guarantee
- **Total Recognized Languages:** `100` official top-level GitHub Linguist `programming` & `markup` languages
- **Exact Byte Size per Language:** `32,768` bytes (`32 KiB`, UTF-8, LF) — **0 bytes variance**
- **Share per Language:** **1.0000%** (`100 × 1.00% = 100.00%`)
- **Zero Collisions:** Every file path is explicitly bound in `.gitattributes` with `linguist-language=<Name> linguist-detectable=true linguist-generated=false`, and non-code files (`.json`, `.csproj`, `.fsproj`, `.vbproj`, `.md`) are excluded with `linguist-detectable=false`.

> **Note on GitHub's UI:** GitHub's repository sidebar displays the top 6 languages individually and groups languages 7–100 into **Other** (producing a hilarious `1.0% / 1.0% / 1.0% / 1.0% / 1.0% / 1.0% / Other 94.0%` sidebar!), while the GitHub REST API (`GET /repos/{owner}/{repo}/languages`) and the in-game **100-Language Rainbow Bar** show all 100 languages at `1.0%` each.

## 🚀 How to Play (Zero Extra Installs Required!)

### ☁️ One-Click Deploy on Vercel
[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FCallMeRyanYT%2FEvil)

Import `CallMeRyanYT/Evil` in Vercel with zero configuration (`vercel.json` serves `public/` from Edge CDN and runs `api/index.py` with all 24 live VM interpreters, SQLite, binary WebAssembly emitter, XML/XSLT Codex, and all 100 language modules!).

### Windows (One-Click Local — Full 16/16 Native Compilers)
Double-click **`play.bat`**, or run:
```bash
node server.mts
```
### macOS / Linux
```bash
bash native/shell/evil_pipe.sh --launch
# or directly:
node server.mts
```
Then open **http://localhost:6660**!

## 🎮 Controls & Modes
- **`WASD` / Arrow Keys** — Move (until Brainfuck, FreeBASIC, Ruby, or Lua inverts them!)
- **Mouse Aim + Left Click** (or **`F`** Auto-Fire) — Fire Compiler Bolts
- **`SPACE`** — Segfault Dash (brief invulnerability)
- **`E` / Right-Click** — GC Purge Pulse (vaporizes nearby bullets & damages bosses)
- **`TAB`** — Open the live **100-Language XSLT Grimoire & Source Inspector**

**Three Modes:**
1. **⚔️ 100-Language Gauntlet** — Survive rotating language curses and native mega-bosses to conquer all 100 slices on the live GitHub Rainbow Bar.
2. **🔥 Chaos Overdrive** — Stacks **2 random languages simultaneously** (e.g., CSS 180° flip + G-code CNC lasers + Brainfuck inverted controls).
3. **🧪 100-Language Sandbox** — Click any slice of the 100-language rainbow bar to view its real source code and click **Unleash Curse Now** on demand!

## 🏗️ 4-Tier Zero-Breakage Architecture (100 Languages)

| Tier | Count | Execution Mechanism | Languages |
| :--- | :---: | :--- | :--- |
| **Live Browser Core** | **6** | Runs directly in your browser (Canvas 2D, WebGL2/1, `XSLTProcessor`, `WebAssembly.instantiate`, DOM/CSS) | HTML, CSS, JavaScript, GLSL, XSLT, WebAssembly |
| **Native Host Engines** | **16** | Compiled & executed live on the host via `node`, `python`, `rustc`, MSVC/GCC, `dotnet`, `javac`/`java`, `powershell`, `cmd`, `cscript`, `bash`, `perl`, `gawk`, `sed` | TypeScript, Python, Rust, C, C++, C#, F#, Visual Basic .NET, Java, PowerShell, Batchfile, VBScript, Shell, Perl, Awk, sed |
| **Live VM-Interpreted** | **24** | Executed directly by built-in spec interpreters in `runtime/polyglot_vm.py` (Brainfuck VM, Befunge-93 2D VM, Forth Stack VM, S-Expression VM, Prolog Unifier, PostScript Vector VM, CNC G-code Cutter, BASIC Interpreter, SQLite SQL Executor, Stylesheet Compiler, Template Renderer) | Brainfuck, Befunge, Forth, Common Lisp, Scheme, Clojure, Racket, Emacs Lisp, Janet, Fennel, Prolog, PostScript, G-code, FreeBASIC, PLpgSQL, PLSQL, SCSS, Sass, Less, Stylus, Handlebars, Mustache, Pug, EJS |
| **Iconic Polyglot Modules** | **54** | Genuine, idiomatic source code live-parsed & evaluated by the Polyglot Source Evaluator (auto-graceful, never breaks if compilers are absent) | Go, Ruby, PHP, Lua, Kotlin, Swift, Scala, Dart, Zig, Nim, Crystal, Elixir, Erlang, Haskell, OCaml, Standard ML, Julia, R, MATLAB, Fortran, COBOL, Pascal, Ada, D, V, Odin, Gleam, Groovy, Tcl, Solidity, Move, Vyper, Verilog, VHDL, Assembly, LLVM, WGSL, HLSL, CoffeeScript, LiveScript, Nix, HCL, Starlark, CUE, Dhall, Jsonnet, Makefile, CMake, Dockerfile, Smalltalk, Elm, PureScript, Haxe, GDScript |
