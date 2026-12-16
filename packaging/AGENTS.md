# Notes for agents: installer

The rules in the repository root apply here too.

- Do not run a packaged installer on the development machine: it would overwrite the uninstall entry and shortcuts of an installed Argus. Installation and uninstallation are covered by the silent install test in the `package.yml` workflow and by the user's checks in a virtual machine.
- The branch logic of the uninstall hooks can be verified by building a test package with NSIS's makensis in which the service registry key and the Program Files path are replaced; write it only to a scratchpad.
- The installer hooks (`windows/installer-hooks.nsh`) cannot read the JSON catalogs: prompt text is maintained in `locales/en-US/installer.json` (the installer is English only), `LangString`s for NSIS are generated at packaging time, and the hooks reference text keys through the `ARGUS_TEXT` macro.
- When running an installer or uninstaller from Git Bash, `/S` and `/D=…` are rewritten into paths and the program then shows its UI: use PowerShell's `Start-Process`, or set `MSYS_NO_PATHCONV=1`.
