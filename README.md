<div align="center">

<img src="resources/logo.svg" width="112" height="112" alt="Argus logo">

# Argus

**A fast, modern, information-rich Windows task manager**

Windows 10 / 11 (x64 and ARM64) · AGPL-3.0-or-later

[Features](#-features) · [Comparison](#-comparison-with-windows-task-manager) · [Build](#-build-from-source) · [Documentation](#-documentation)

</div>

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/screenshot-en-dark.png">
  <img src="docs/images/screenshot-en-light.png" alt="The Argus Processes page with apps sorted by name. Charts above the list show the last minute of CPU, memory, disk, network and GPU activity.">
</picture>

<br>

Argus queries Windows native APIs directly in Rust, with an interface built on GPUI Kit native components and charts that flow smoothly at the display's refresh rate. The project is named after Argus Panoptes, the hundred-eyed giant of Greek mythology.

## ⚡ Comparison with Windows Task Manager

| | Argus | Windows Task Manager |
| --- | --- | --- |
| Switching pages and sorting | 28–52 ms | 127–871 ms |
| Cold start | 739 ms | 2970 ms |
| Resource usage history | 30 days by default; shows the busiest processes at any past moment | Performance charts show the last 60 seconds |
| Hardware readings | CPU temperature (requires kernel sensors) and power, disk health and SMART attributes | No CPU temperature or disk health |
| Troubleshooting | File locks, connections and ports, resource leak alerts | None; connections and file handles need Resource Monitor |

Times are medians on an idle PC, from the mouse click (for a cold start, from launching the program) until the window shows the complete target view. On a busy PC the gap widens: sorting in Windows Task Manager takes 2.5 seconds while Argus stays under 100 ms. For the full comparison and test conditions, see [Comparison with Windows Task Manager](docs/start/comparison.md).

## ✨ Features

<table>
<tr>
<td width="50%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/features/processes-en-dark.svg"><img src="docs/images/features/processes-en-light.svg" width="390" alt="The Processes page switches from the apps view to the process tree; a search for code then leaves Visual Studio Code and its child processes"></picture><br><b>Processes</b>: browse by app, process tree, or list; search, sort, and end a whole tree. Select multiple processes to end them or change their priority together. Programs that appear to leak handles or processes are marked.</td>
<td width="50%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/features/performance-en-dark.svg"><img src="docs/images/features/performance-en-light.svg" width="390" alt="The Performance page shows CPU utilization, speed, temperature, and power, with a chart for each P-core and E-core"></picture><br><b>Performance</b>: per-core CPU load, speed, temperature, and power, plus memory, disks (including health and SMART attributes), network, and GPU</td>
</tr>
<tr>
<td width="50%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/features/history-en-dark.svg"><img src="docs/images/features/history-en-light.svg" width="390" alt="On the History page, 3 days is chosen from the time range list, then two periods on the chart are clicked in turn, and the busiest processes in each are listed below"></picture><br><b>History</b>: choose a time range and click any moment on the chart to see the busiest processes at that time</td>
<td width="50%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/features/files-en-dark.svg"><img src="docs/images/features/files-en-light.svg" width="390" alt="A spreadsheet is dropped onto the window; a dialog lists Excel and Windows Explorer as using it, and one of them is ended"></picture><br><b>File locks</b>: drop a file or folder onto the window to list the processes using it</td>
</tr>
<tr>
<td width="50%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/features/rules-en-dark.svg"><img src="docs/images/features/rules-en-light.svg" width="390" alt="HandBrake is right-clicked, its priority is set to Low, and then Efficiency mode is turned on"></picture><br><b>Context menu</b>: set priority, turn on Efficiency mode, or add a rule that applies at every start</td>
<td width="50%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/features/ports-en-dark.svg"><img src="docs/images/features/ports-en-light.svg" width="390" alt="A search for 8080 on the Connections page finds the process listening on the port and the one connected to it, and the connection is closed"></picture><br><b>Connections and ports</b>: find connections and their processes by port, and close them</td>
</tr>
</table>

<table>
<tr>
<td width="50%" valign="top"><b>Services and startup apps</b><br>Start, stop and delete services, change their startup type, and enable, disable or delete startup apps. Startup includes non-system scheduled tasks and supports filtering by the “Location” column.</td>
<td width="50%" valign="top"><b>Tray and monitors</b><br>The tray icon shows live CPU usage, and the desktop and taskbar monitors keep readings on screen; <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>Esc</kbd> shows or hides the window at any time</td>
</tr>
<tr>
<td width="50%" valign="top"><b>Task Manager replacement</b><br>Can <a href="docs/architecture/task-manager.md">replace Windows Task Manager</a> and open on <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Esc</kbd>; runs new tasks and restarts Windows Explorer. Run new task offers five choices under Run as.</td>
<td width="50%" valign="top"><b>Look</b><br>Mica backdrop, following the system accent color and light or dark theme</td>
</tr>
<tr>
<td colspan="2" valign="top"><b>Permissions and privacy</b><br>Every process is visible to a standard user; the privileged service and administrator startup are optional. Argus makes no network connections: no telemetry, no crash reporting, no update checks (<a href="PRIVACY.md">privacy policy</a>)</td>
</tr>
</table>

<sub>Owing to the space and image formats a README allows, the demos above are simplified redrawings of the Argus interface with sample processes and data. They are for reference only; the application itself is authoritative.</sub>

## 📦 Installation

Argus is built from source; see [Build from source](#-build-from-source). For the differences between the installed and portable versions, see [Installation](docs/start/install.md).

## 💻 System requirements

- **Operating system**: Windows 10 version 22H2 (build 19045) or later, including Windows 11 (x64 and ARM64)
- **Graphics**: a graphics device and driver supporting DirectX 11

See [compatibility](docs/guide/hardware-data.md#system-compatibility) for tested Windows versions, feature differences, and permission requirements.

## 🔑 Keyboard shortcuts

| Action | Keys |
| --- | --- |
| Switch pages | <kbd>Ctrl</kbd>+<kbd>1</kbd> … <kbd>Ctrl</kbd>+<kbd>9</kbd> |
| Next / previous page | <kbd>Ctrl</kbd>+<kbd>Tab</kbd> / <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Tab</kbd> |
| Search processes | <kbd>Ctrl</kbd>+<kbd>F</kbd> |
| Temporarily pause updates | Hold <kbd>Ctrl</kbd>; release to resume (Processes and Performance) |
| Open details | <kbd>Enter</kbd> |
| End task | <kbd>Alt</kbd>+<kbd>E</kbd> or <kbd>Delete</kbd> (<kbd>Shift</kbd>+<kbd>Delete</kbd> skips the confirmation) |
| Show or hide the window (global) | <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>Esc</kbd> |

The full shortcut list is available in Settings → Keyboard shortcuts → View shortcuts, and further usage details are covered in the [user guide](docs/guide/README.md).

## 📚 Documentation

The documentation lives in `docs/`.

| Document | Overview |
| --- | --- |
| [Getting started](docs/start/quick-start.md) | Quick start, an introduction to Argus, installation, comparison with Windows Task Manager |
| [User guide](docs/guide/README.md) | Interface and operations, background tray and shortcuts, settings, hardware data sources and limitations |
| [Development guide](docs/development/README.md) | Environment and commands, builds and caches, performance baselines and measurement |
| [Architecture](docs/architecture/README.md) | System layers and data flow, tech stack, module responsibilities |
| [Design](docs/design/README.md) | Design principles, chart animation, window appearance and materials |
| [Known issues](docs/known-issues.md) | Known limitations of the current version |
| [Changelog](changelog/en-US.md) | Detailed changes in each release |

## 🔧 Build from source

Prerequisites:

- Rust `stable-x86_64-pc-windows-msvc` or `stable-aarch64-pc-windows-msvc` toolchain (1.100.0 or later)
- Node.js 26.x from 26.15.0 (24.x LTS from 24.24.0 is also supported) and pnpm 12.29.0
- Visual Studio Build Tools ("Desktop development with C++" workload)

Run the following commands in PowerShell from the repository root:

```powershell
.\start.bat           # development mode: Rust and resource changes rebuild and restart automatically; a failed build keeps the running instance
.\start.bat build     # release build: outputs target\release\argus.exe
```

For code checks, packaging the installer, and cleaning caches, see the [development guide](docs/development/README.md).

## 🤝 Contributing

Issues and pull requests are welcome; please read the [contributing guide](.github/CONTRIBUTING.md) first. Report security vulnerabilities privately as described in the [security policy](.github/SECURITY.md).

## 🧭 Roadmap

See the [changelog](changelog/en-US.md) for released changes and the [roadmap](docs/roadmap.md) for planned work. Current priorities include the following.

- [ ] **Expanded hardware sensors**: continuing to broaden consumer hardware sensor coverage through the official PawnIO driver (see [hardware coverage](docs/guide/hardware-data.md))
- [ ] **Extended keyboard shortcuts**: distinguishing left and right modifiers, and supporting combinations of only modifier keys or of two non-modifier keys

## 🙏 Acknowledgements

Argus is built upon the following open-source projects, with sincere thanks:

| Project | Used for |
| --- | --- |
| [GPUI Kit](https://gpui-kit.com/) | Native desktop components, windows, tables, and charts |
| [windows-rs](https://github.com/microsoft/windows-rs) | Rust bindings for Windows native APIs |
| [Biome](https://biomejs.dev/), [NSIS](https://nsis.sourceforge.io/) | Development checks and Windows packaging |
| [serde](https://serde.rs/), [reqwest](https://github.com/seanmonstar/reqwest) and other Rust crates | Serialization, networking, and other foundational functionality |
| [PawnIO](https://pawnio.eu/), [PawnIO.Modules](https://github.com/namazso/PawnIO.Modules) | Signed driver and collection modules behind the optional kernel sensors |
| [ZenStates-Core](https://github.com/irusanov/ZenStates-Core), [LibreHardwareMonitor](https://github.com/LibreHardwareMonitor/LibreHardwareMonitor), [GNR-SMU](https://github.com/Kyworn/gnr-smu) | CPU register layout references such as AMD SMU tables |
| [Intel IGCL](https://github.com/intel/drivers.gpu.control-library), [AMD ADL](https://github.com/GPUOpen-LibrariesAndSDKs/display-library) | GPU telemetry interfaces |

All third-party components and their license notices are listed in [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).

## 📄 License

Argus is free software, released under the [GNU Affero General Public License](LICENSE), version 3 or (at your option) any later version (`AGPL-3.0-or-later`).

<div align="center">
<br>
<sub>Argus · Task manager for Windows · © 2026 Argus contributors</sub>
</div>
