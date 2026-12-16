<!--
Keep the core sections concise and remove optional sections that do not apply.
Keep the description, screenshots and validation results current with the final changes.
-->

## Summary

<!-- In 1–3 sentences, state the problem and the resulting behavior. -->

## Motivation

<!--
Describe the trigger, the problem or need, and why the change is useful. For a fix, give reproduction steps and the expected result.
Use Refs #123 for related issues and Closes #123 for issues fully resolved by this PR.
-->

## Approach

<!-- Explain the root cause or key design, why this approach was chosen, and relevant tradeoffs. -->

## Changes

<!-- List the main changes by feature or module and explain their effects beyond the summary. -->

## References (optional)

<!-- Link relevant discussions, technical documentation or implementations, and explain how each informed this change. -->

## New features (optional)

<!--
Give the entry point, usage steps, defaults, scope, limits and visible outcome.
Describe the behavior with no data, an unavailable action, or a target state already reached.
-->

## Optimizations (optional)

<!--
State the goal and observed result. Show relevant before/after views for interaction or layout improvements.
For performance work, give both revisions, the method, environment and measurements under comparable loads, using the relevant sampling cost, CPU, GPU, memory or presented frame rate.
-->

## Impact and dependencies

<!--
Write "None" where applicable. Explain compatibility and upgrade effects for settings, history formats, IPC or permissions; declare breaking changes as described in the contribution guide.
For dependent PRs, give the merge order and a comparison link showing this PR's own changes.
-->

- Affected behavior:
- Compatibility and permissions:
- PR dependencies and merge order:

## UI screenshots

**Changes to UI layout, styling, text, interaction or visibility require screenshots of the resulting UI.**

<!--
Upload or embed screenshots in the PR, captured from a build of this PR. Add a before view for an existing UI where available; a new UI only needs an after view.
Identify the screen, interaction state, theme, window size and scale. Include small-window or large-text cases where relevant. Capture the affected window or region.
Label simulated data. Add a recording or frame sequence for interaction, animation or scrolling issues.
For changes without UI impact, write "No UI changes" here.
-->

## Validation

<!--
List the checks or steps actually performed and their results, appropriate to the change. Identify real collection, simulated data, mocked commands or VM testing.
For fixes, cover the original reproduction and relevant edge cases. If only part of the checks ran, list the exact commands. Support pre-existing main-branch failures with the baseline commit and the same command in the same environment.
See the contribution guide for validation scope and methods. Explain the coverage of any reused results.
-->

- Tested commit or build:
- Environment and data source:

| Command or steps | Expected | Actual result and evidence |
| --- | --- | --- |
| | | |

- Unverified scenarios and reasons:

## Checklist

<!-- Check completed items and mark conditional items N/A when they do not apply. -->

- [ ] The title and commit messages follow Conventional Commits.
- [ ] Validation appropriate to the change is complete and actual results are recorded.
- [ ] UI changes include viewable after screenshots, including interaction and visibility fixes.
- [ ] Changes affecting ongoing resource use include comparative measurements.
- [ ] Added or changed UI text lives in `locales/` and passes `pnpm i18n`.
- [ ] Behavior changes are reflected in the relevant documentation.
- [ ] Dependency changes include an updated `THIRD-PARTY-NOTICES.txt`.

<!-- Description and validation guidance: .github/CONTRIBUTING.md -->
