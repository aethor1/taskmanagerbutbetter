# Notes for agents: docs

Before changing `docs/`, read the [documentation style guide](development/docs-style.md): document categories, page structure, prose, formatting semantics, and checking methods are all there; this file lists only what agents tend to get wrong.

## Audience layers

- `README.md` (repository root): the public introduction, modeled on a typical open-source project: what it is, a summary of the comparison with the system Task Manager, features, system requirements, shortcut summary, documentation entry points, how to build, and a roadmap summary. User-facing content comes first, and developer-facing content such as building and contributing comes after. Keep it short, with no implementation details or measurement procedures; the numbers in the comparison summary come from `docs/start/comparison.md` and are updated together when the measurement is redone. Internal development rules (commit conventions, CI) are not written in it either, including explanatory text after documentation links.
- Heading emoji in the README must not carry the variation selector U+FE0F (such as in the keyboard, tools, and map emoji): GitHub keeps this invisible character when generating anchors, so links of the `#-heading` form break.
- To update the README preview images, run `node scripts/readme-previews.mjs`. It uses a window built from the current source and captures Windows 11's active Mica backdrop, showing the mock apps in ascending name order with their real icons. The four images share one stretch of continuously measured CPU, memory, disk, network, and GPU load; check each of them in both light and dark themes.
- `README.md` links to the documentation in `docs/`. It keeps the license, the third-party acknowledgements, and the pointers to `PRIVACY.md`.
- `docs/`: the documentation for users and developers, in English. `AGENTS.md` (root and subdirectories): rules and lessons for AI agents only. Content that constrains agent behavior (the scope of asking for consent, things to state in replies, how to use agent tools) is not written in `docs/`, and explanations meant for people must not live only in `AGENTS.md`.

## Changing documentation

- After finishing, run `pnpm docs:lint <changed files…>`. It also checks all paths and anchors in the repository that point into `docs/` (README, changelog, `.github/`, script comments, and each `AGENTS.md`); after moving a page or changing a heading, update those references as it prompts.
- Headings that the changelog and earlier published releases link to as anchors (such as `guide/README.md#history` and `guide/hardware-data.md#consumer-hardware-compatibility`) cannot be changed any more: keep the heading name; when the content moves to another page, keep a heading of the same name on the original page, summarize it in a sentence or two, and link to the new location.
- The **View solution** link under an error in the UI opens the headings listed in `src-gpui/src/help.rs` (mostly in `guide/troubleshooting.md`), if that mapping is still present. Installed older versions still open these anchors: keep the headings under their original names, and when adding new links, register the heading in that file.
- When rewriting or splitting pages, keep all the original facts and change only the organization and wording; when you find content that disagrees with the code, check the code, correct it, and say so in your reply.
- Do not write acceptance checklists, and do not write notes such as "pending acceptance" or "not yet measured": tell the user in your reply about anything that the user needs to check in a particular environment.
- When code behavior changes (shortcuts, settings items, defaults, module responsibilities, IPC commands), update the corresponding page; the root README's feature list and shortcut table hold only the most commonly used content.
- Argus makes no network connections. Documentation must not describe or promise update checks, downloads, mirrors, proxies, telemetry, remote services, or links that send data anywhere; PawnIO is installed manually by the user.
- Documentation-only changes are checked by reviewing the diff and the links, per the verification scope in the root directory.
