# AGENTS.md

Rules and lessons for AI agents working in this repository. Explanations for people live in `README.md` and `docs/` (index: `docs/README.md`) and are not repeated here. This file holds only the rules that apply everywhere; before changing files in the directories below, read that directory's AGENTS.md:

- `crates/argus-core/AGENTS.md`: collection layer
- `crates/argus-app/AGENTS.md`: launching programs with standard permissions
- `src-gpui/AGENTS.md`: native host, windows, and UI
- `vendor/AGENTS.md`: patches to and upgrades of vendored GPUI
- `tools/window-probe/AGENTS.md`: how to start test instances, step files, mock snapshots, measurement scenarios, and performance measurement
- `scripts/AGENTS.md`: how to write scripts
- `changelog/AGENTS.md`: changelog content and format; read before touching the changelog
- `.github/AGENTS.md`: how workflows are triggered and action versions
- `packaging/AGENTS.md`: installer text and tests
- `docs/AGENTS.md`: documentation organization and writing

## Project

Argus is a Windows task manager: a Rust collection layer `argus-core` (NT native APIs, no WMI) plus a native GPUI Kit UI and host. The goal is a smooth, good-looking, modern, information-rich tool; stutter and performance regressions count as defects. Progress is tracked in `docs/roadmap.md`.

Argus makes no network connections: no update checks, no telemetry, no downloads. Do not add any code path that contacts the network; see `PRIVACY.md`.

## Hard constraints

- **Get the user's agreement first** before adding any capability that needs administrator permission, a kernel driver, or the privileged service. Hardware data is read only through the existing privileged service and the fixed PawnIO modules; record anything that cannot be obtained in the roadmap instead of working around it. PawnIO itself is installed manually by the user; Argus never downloads or installs it.
- Check `git status` and `git diff` before starting: treat the current working tree as the truth and identify uncommitted changes made by other people or other agents. Never silently overwrite someone else's uncommitted changes; when a replacement is needed, save the original changes as a patch first and say so in your reply. If the build fails on a symbol you have not touched, someone else's change is usually half-written; retry later or build in a separate worktree.
- Choose evidence to fit the problem: for functional defects, verify the key hypothesis with an existing reproduction, a log, or a relevant test; performance conclusions need measurements; for window visual issues, check the actual picture with a window capture (see `docs/design/window.md`). Documentation, comments, and static text changes are checked as described below.
- Do not elevate privileges on the development machine yourself. For code that needs an administrator environment (the privileged service, Task Manager replacement), first verify the key hypothesis under standard permissions with an equivalent experiment (for example, token behavior can be exercised on the linked token of a restricted token, or on a low-integrity process), then test for real in a disposable environment such as the lab VM (`scripts/lab-vm.mjs`), where administrator operations, installers, and system setting changes need no further consent. State in your reply which parts remain untested and in which environment they need checking.
- Breaking changes (no longer reading an old data format, removing compatibility code, deleting a feature) always need the user's agreement first, with the benefit and the maintenance burden explained; one agreement covers only that one item. By default, keep existing data and behavior working. Code that reads or migrates settings and data written by version 0.5 and later is upgrade compatibility, not legacy code to clean up.
- Pushing, tagging, and releasing wait for an explicit request from the user.
- Do not run a packaged installer on the development machine: it would overwrite the uninstall entry and shortcuts of an installed Argus (see `packaging/AGENTS.md`).

## Do not disturb the desktop in use

The development machine is usually in use by someone at the same time.

- Do not bring windows to the foreground or steal focus, and do not capture the whole desktop or record it by desktop duplication, which would capture content unrelated to the project. To look at Argus, capture only its own window (Windows.Graphics.Capture window capture, which works even when the window is covered).
- Start test instances with the existing scripts (`scripts/ui-shots.mjs`, `ui-steps.mjs`, `ui-smoke.mjs`, `perf-native.mjs`, and so on): they use an isolated identifier `--test --identifier dev.argus.taskmanager.test.<tag>`, start hidden, show non-activated at the bottom of the Z-order, watch the foreground throughout, and delete that identifier's directories under `%APPDATA%` and `%LOCALAPPDATA%` when they finish. An instance that does not change the identifier shares the single-instance lock and settings with an installed Argus: when the installed one is running, the launch is forwarded to it; when it is not, the real settings are read and written. When you need to write launch code yourself, follow `tools/window-probe/AGENTS.md`.
- Relaunching, shortcuts, the tray, and Task Manager replacement all request window activation; do not trigger these paths automatically on a desktop in use. Verify system focus on a separate desktop (see also `tools/window-probe/AGENTS.md`).
- An occasional window or dialog popping up is acceptable; a burst of them is not. Try operations that may show UI (shell handlers, file associations, browsers) once on their own, confirm they are quiet before repeating them, keep the repetitions few, and clean up any temporarily registered entries.
- Do not change real system settings on the machine (startup items, services, and so on). Use temporary entries to test those features and clean up afterward.
- Leave development instances that the developer started themselves (`target\native-dev\runs\...\argus.exe` launched by `start.bat`, and its Node watcher process) alone. You may edit source files within the watched range directly; the dev script rebuilds, restarts, and shows the window again automatically, with no need to ask again. When a change spans several files, cannot compile midway, or leaves the picture half finished, run `node scripts/dev-hold.mjs on <reason>` before you start to pause automatic rebuilds, and run `node scripts/dev-hold.mjs off` after finishing and self-checking so the developer never sees the intermediate state; a hold ends automatically after 20 minutes by default, so confirm it is released before wrapping up.
- Close instances you started yourself when done; use test controls only with isolated identifiers.

## Builds and UI checks

- Check the UI with a development build (`cargo build -p argus --bin argus`, about 1 minute per change). When you need release-build behavior but not final numbers, use a quick build (`node scripts/build.mjs --quick`, about 2 minutes): performance comparisons during development, symbolized call-stack sampling, and programs handed to the user to try on another machine (a development build cannot run on a different machine). A release rebuild takes about 8–10 minutes and is used only for performance measurement and final confirmation before delivery; when building from a fresh worktree, use `node scripts/build.mjs`, which first builds the helper programs to embed. For the profiles and their timings, see `docs/development/build.md`.
- Take screenshots, recordings, and checks with `node scripts/ui-shots.mjs <tag> <steps-file>`; after changing the UI, run the affected step files with `node scripts/ui-steps.mjs [name…]`, and for changes that must not alter the picture, compare before and after screenshots with `node scripts/compare-shots.mjs`. Usage is in `docs/development/gpui/verification.md`; interpreting results (including panic exit codes and locations) is in `tools/window-probe/AGENTS.md`.
- `start.bat check` (that is, `pnpm check`) is the full-check entry; run it according to the next section. The steps it includes and other commands are in `docs/development/README.md`. In some agent sandboxes cmd does not look for batch files in the current directory; run `start.bat` by absolute path.
- Changing the linker, toolchain, or `RUSTFLAGS` invalidates the whole dependency cache; do not try it casually. After adding, removing, or upgrading dependencies, run `node scripts/notices.mjs` and commit `THIRD-PARTY-NOTICES.txt`; CI checks that it is up to date.

## Verification scope and frequency

Choose the smallest sufficient verification according to the actual impact of the change, and run it once after a batch of changes has settled.

| Change | Default verification scope |
|---|---|
| Documentation, `AGENTS.md`, comments | Check the diff, the facts, and the links added or changed this time; no build, code tests, or screenshots needed |
| `locales/` text, resource configuration | Format and structure checks for the affected files; run `pnpm i18n` when translation keys or placeholders are involved; look only at the affected UI when layout is affected |
| Local Rust logic | Format check for the relevant crate; choose a compile check, Clippy, or a development build as needed, and run the tests for the affected logic |
| Static UI styling, layout, number formatting | Reuse or produce a development build and check the affected pictures and edge cases; add tests for any real logic change |
| Node scripts | Syntax check for the script and the relevant test files |

- `pnpm verify <the files you changed…>` runs the checks that can run automatically according to the table above (Rust tests use CI's English environment; UI changes include the affected step files); `--plan` only lists them without running. Without files it takes the whole working tree's changes, which in a shared working tree also picks up other people's uncommitted changes. The rules are in `scripts/lib/verify.mjs`: when you add a step file or a page module, register the mapping there (script tests reject step files with no source).
- Reuse results when existing checks already cover the relevant code, dependencies, and configuration; do not rerun code checks when later changes touch only documentation, comments, or commit messages. When a check fails or new changes arrive, rerun only the affected items; widening the scope needs a concrete regression risk.
- Choose among compile checks, Clippy, and development builds by the purpose of the verification; avoid running all of them in sequence for the same conclusion. Prefer reusing existing builds, tests, and probes; new tests should cover real defects or regression risks.
- Use the full check when the user explicitly asks for one, before a formal release, or for broad changes to public interfaces, data formats, dependencies, or the build chain that local verification cannot cover. A local commit, an ordinary branch push, and wrapping up a task do not by themselves trigger a full check.
- Once verification passes, wrap up. Briefly state in your reply the verification actually done and any omissions directly related to this change.

## Commits

Only the easy mistakes are listed here. For the changelog and workflow changes, see also `changelog/AGENTS.md` and `.github/AGENTS.md`.

- After verification matching the scope of the change, you may commit directly to the current branch without asking the user first.
- Use Conventional Commits; by module, the scope is core, service, host, or ui, and is omitted for cross-module changes. Check before committing with `pnpm commitlint --message "<first line>"`, which checks the format and type but not the scope.
- Pick the type according to the real nature of the change; do not write feat or chore every time. Fixing stutter or a visual flaw is fix, a pure performance improvement is perf, and a documentation-only change is docs. When one change spans several kinds, split it into one commit per kind.
- Write the first line as a change a user can understand; it may go verbatim into `changelog/en-US.md`. The body adds the reason, the impact, and necessary implementation details. Do not write routine results such as checks, tests, or builds passing into the commit message; for performance verification keep only a short conclusion or the key comparison figures, not a list of the test process, where the raw data is stored, or notes about the agent's work.
- Incompatible changes (settings or history data formats, the privileged service IPC protocol, removing a feature or shortcut, command-line arguments) get a `!` before the colon and a `BREAKING CHANGE:` footer.
- The environment does not support interactive `git add -p`. When changes in one file must be split across commits, or the file holds someone else's uncommitted changes, list the hunks with `node scripts/stage-part.mjs <file>`, then stage only some of them with `node scripts/stage-part.mjs <file> <hunk numbers,…> [--leave <text>]`; it does not modify the working tree. Check the staged content with `git diff --cached` before committing: someone else may have just added changes in the same file.
- Version numbers of data formats and protocols (history files, watch files, the privileged service IPC protocol, and so on) change at most once since the previous release tag; old-layout files written by development builds are cleared only by the dev script and are not handled in application code. Before changing these formats or protocols, follow the "Format and protocol version numbers" section of `crates/argus-core/AGENTS.md`.

## Logs and privacy

- The log (`%LOCALAPPDATA%\<identifier>\logs\diagnostics\argus.log`) is attached to public bug reports: do not write process command lines, credentials, URL parameters, account names, file contents, or unfiltered raw exception text into it. What may be logged, and how to write paths and rate limits, is in the "Diagnostic logs" section of `crates/argus-core/AGENTS.md`.
- Content committed to the repository (documentation, AGENTS.md, comments, mock data) must not describe the developer's own machine or habits: no user names, user directories, installed software, what runs in the background, real serial numbers, MAC addresses, or IP addresses. Hardware specifications of verification environments (processor and graphics card models, logical processor count, refresh rate) may be written. Mock data uses fictional values (Contoso, documentation-reserved address ranges, locally administered MAC addresses).

## Performance measurement

When changing logic that affects sustained cost, such as frame scheduling, animation, drawing paths, caching, or sampling frequency, measure the actual presented frame rate, CPU, GPU, and memory with the window probe, and compare before and after with `node scripts/perf-ab.mjs`. For static layout, fonts, number formatting, and text changes, check only the relevant pictures by default, and measure when signs of a performance regression appear. Before measuring, read `docs/development/performance.md` (conditions, methods, and interpretation) and the "Performance measurement" section of `tools/window-probe/AGENTS.md`.

## Conventions

- Communicate with the user (replies, progress notes, reports) in the language the user uses. Code comments are in English.
- User-visible text (UI, tray, errors returned to the UI, SCM display names) is not written in code but in `locales/`: read static text with `theme::label` in the UI, and use `argus_core::tr!` for text with placeholders. Logs, panics, and comments are in English.
- Write UI text, the README, and the user guide in formal written English: no colloquialisms; keep wording for the same concept consistent with the Settings page.
- Rust tests must not assert specific user-facing text and must not call `set_locale` (tests run in parallel and the language is process-wide). CI runs on English Windows with a 1024×768 screen: simulate it locally with `ARGUS_LOCALE=en-US cargo test --workspace`, and do not have tests request a larger real window.
- When behavior changes (shortcuts, settings, defaults, module responsibilities), update the matching documentation in `docs/`; the rules are in `docs/AGENTS.md`.
- Do not write a migration when changing the default of a setting or UI preference: `settings.json` stores only items that differ from the default (likewise within groups; group structs need `#[serde(default)]`), and UI preferences are written only when chosen, so users who never changed them simply get the new default. When a saved value must also change on upgrade (an old choice loses meaning after a redesign; a new version starts reading a key the old version only wrote), append one step at the end of `MIGRATIONS` in `crates/argus-view-logic/src/prefs.rs`, which runs once per profile; when the format or meaning of a value changes, convert the old value where it is read. `Settings::migrate` runs on every load and holds only idempotent corrections.
- Put the logic of a new feature in its own module and add tests; when parameters multiply, collect them in a struct, and split files before they bloat, to avoid excessive coupling between modules. Do not add dependency cycles between the top-level modules of each crate (script tests reject them): when a cycle appears, break one direction of the reference as described in the "Module Dependency Cycles" section of `docs/development/README.md`, and do not write the cycle into the baseline.
- Launch programs with standard permissions from a process running as administrator only through `argus_app::tasks` (reasons and troubleshooting are in `crates/argus-app/AGENTS.md`).

## Environment and tools

- The project is built with the MSVC toolchain; the development machine's default toolchain is GNU, and a `rustup override` (`stable-x86_64-pc-windows-msvc`) is set on the repository directory. Do not change the user's global default toolchain and do not remove this override. Worktrees outside the repository directory do not have the override; use `cargo +stable-x86_64-pc-windows-msvc` there. For builds or changes that need to be separated from the main working tree, create a worktree under `target/worktrees/` with `node scripts/worktree.mjs add <name>` (it keeps the override; `remove` cleans up).
- `target/` holds only build outputs and test output: `start.bat clean all` is `cargo clean` and empties it. Do not keep anything there that cannot be regenerated: put in-progress design drafts and their tools in `design.local/<topic>/`, and finished investigations, raw measurement data, and deliverables in `archives.local/<date>/` with a line in that directory's `README.txt`. Both are ignored through `*.local` and stay out of Git.
- Cargo decides whether to rebuild by file time: restoring a file with a copy that preserves its original time makes artifacts built from other content look up to date. After restoring, update the file time, or restore by writing the content.
- Windows PowerShell 5.1: double quotes in arguments passed to native programs are stripped (write the JS into a file and pass the path); a .ps1 without a BOM is read as ANSI, so a .ps1 containing non-ASCII text must be saved as UTF-8 with BOM.
- Edit source files with the editing tool. For a very large file, search for line numbers first, read only the relevant section using the read tool's offset and line count, and then edit that section; do not write node or shell scripts that replace text by anchors, which is the most common kind of failed command in the past (unpaired quotes or heredocs, anchors that do not match the whitespace in the file), and a failure can also replace only part of the text. Use a script only for mechanical replacements across many files, and require that every anchor matches exactly once, otherwise write no file.
- In Git Bash, writing text that contains backticks, `$`, or backslashes with `node -e "…"`, `sed`, or a heredoc makes the shell treat them as command substitution, variables, or escapes and silently corrupts the Rust comments, paths, and documents being written; a long heredoc may also be truncated by the tool layer. Write such scripts to a file with the file tool first and then run it. A Git Bash `/c/…` path passed to node is read as `D:\c\…`; write paths passed to node as `C:/…`. Do not run `python -`, which waits on standard input forever.
- Git Bash rewrites arguments that start with `/` into paths (so NSIS's `/S`, `taskkill`'s `/PID`, and the like stop working): run such Windows programs with PowerShell's `Start-Process`, or set `MSYS_NO_PATHCONV=1`.
