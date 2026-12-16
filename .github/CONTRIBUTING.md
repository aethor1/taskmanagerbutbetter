# Contributing

Thank you for your interest in Argus. Please read this page before opening an issue or pull request.

## Reporting Issues

- Issue templates cover bug reports, incorrect readings, and feature requests. Limit each issue to a single problem or request.
- Bug reports and incorrect readings need diagnostic information: on the **About** page, click **Copy diagnostic info** and paste the result, which includes the version, runtime status, hardware, and display settings. If an older build lacks this button or Argus cannot start, give the full Argus version, the Windows version, and the installation method.
- Bug reports and incorrect readings must include diagnostic logs; issues without logs will be closed directly. The logs are under **About → Open log folder**; if Argus cannot start, enter `%LOCALAPPDATA%\dev.argus.taskmanager\logs\diagnostics` in the File Explorer address bar. Attach logs that cover the time of the problem and note the time and time zone. For a whole-system freeze or a blue screen, use existing records and do not trigger it again just to fill out the form.
- Do not disclose security vulnerabilities publicly; report them privately as described in the [security policy](SECURITY.md).

## Pull Requests

- For larger changes (new features, architecture changes, new dependencies), open an issue first to discuss the direction.
- Keep each pull request to a single topic.
- For features that need administrator permission or a kernel driver, first explain the necessity and the security boundary in an issue.

> [!IMPORTANT]
> Pull requests that touch the UI must be thoroughly verified and include screenshots and recordings; a larger UI redesign in particular must provide them in full. All UI design must meet modern UI standards and match the existing in-app design; the principles are in the [design principles](../docs/design/README.md). Contributions with poor-quality front-end design are not accepted, and pull requests that do not meet these requirements will be closed directly.

### PR description

- Fill in the [PR template](pull_request_template.md): summary, motivation, approach, changes, impact, and validation; fill in references, new features, and optimizations as needed. Keep simple changes short.
- For a new feature, describe the entry point, steps, default state, scope, and result of the operation, including the cases of no data, an unavailable action, or a target state already reached. For settings, history formats, IPC, or permissions, describe compatibility and upgrade impact; when depending on other PRs, list the merge order and provide a comparison link for the standalone change.
- UI changes must include screenshots of the actual running UI after the change, including fixes to layout, styling, text, interaction, and display behavior. A before view is recommended for adjustments to an existing UI; changes to interaction, animation, or scrolling, and larger UI redesigns, must also include a recording or a sequence of frames. Upload or embed images in the PR body and state the page state, theme, window size, and scale; say so when mock data is used. Screenshots contain only the relevant window or region; for the method, see [verification](../docs/development/gpui/verification.md).
- A validation record includes the commit or build version, the environment, the data source, the steps or commands, expected and actual results, and the scenarios not covered with the reasons. For a failure already present on the main branch, attach the baseline commit and a comparison run in the same environment with the same command. When later changes affect behavior, update the description, screenshots, and validation results.

### Development environment

For requirements, common commands, and verification methods, see the [development guide](../docs/development/README.md); for code structure, see the [architecture](../docs/architecture/README.md).

### Checks before submitting

- Complete local verification according to the scope of impact: write documentation per the [documentation style guide](../docs/development/docs-style.md), run `pnpm docs:lint`, and check the diff and the facts; check comments against the diff and the facts; check the format of text and run `pnpm i18n`; run the relevant tests and the necessary compile checks for Rust and script changes; check the actual picture and interaction for UI changes.
- Before a formal release, or for broad changes to public interfaces, data formats, dependencies, or the build chain that local verification cannot cover, run the complete `start.bat check`: Biome, documentation checks, text checks, generated-code checks, script tests, rustfmt, Clippy (`-D warnings`), and Rust tests. CI for a PR still runs the complete checks, and also checks commit messages, dependency vulnerabilities, and third-party license notices.
- For changes that affect sustained cost (sampling, drawing, animation, caching, or scheduling), provide comparison data and measurement conditions according to [performance baselines and measurement](../docs/development/performance.md); for static layout and text changes, check the relevant pictures. Stutter and performance regressions count as defects.
- When behavior changes (shortcuts, settings, defaults, module responsibilities), update the relevant documentation. After dependencies change, run `node scripts/notices.mjs` and commit the updated `THIRD-PARTY-NOTICES.txt`.

### Commit messages

Both commit messages and pull request titles must follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/), in the form `<type>(<scope>): <description>`. Use a type that matches the real nature of the change (`feat`, `fix`, `perf`, `docs`, `refactor`, `test`, `build`, `ci`, `chore`) and, where it helps, a module scope (`core`, `service`, `host`, `ui`). Pull requests are checked automatically; locally you can run:

```bash
pnpm commitlint origin/main..HEAD
```

### Code conventions

- UI text is written in formal English and lives in `locales/`; code comments are in English.
- The collection layer uses only NT native interfaces and Win32 APIs and does not introduce WMI; it must work under standard user permissions.
- Text files use LF line endings, and `.bat` files use CRLF.

## AI-assisted contributions

Issues and pull requests written with AI assistance must say so in the body and state the model name and version used. Whether it was used to tidy the text or to write code and documentation, give the specific model name and version number; do not write only "AI" or a tool name.

Issues that are purely AI-generated, lack context, were not checked by a person, or do not clearly describe the specific situation will be closed directly.

## License

Contributions submitted to this repository are licensed under the same terms as the project, the [GNU Affero General Public License](../LICENSE) version 3 or any later version (AGPL-3.0-or-later).
