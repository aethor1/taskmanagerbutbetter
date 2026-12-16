# Settings

This page covers the layout and general behavior of the Settings page. Settings, options, defaults, and effects for each section are documented on their respective subpages, and Kernel sensors and Replace Task Manager under **Permissions** each have dedicated pages as well.

The left sidebar lists the full name of each section, sizing its width to the display language and font size. A search box at the top of the list filters settings on the page in real time (press Ctrl+F to focus it and Esc to clear). The sidebar highlights the current section as you scroll, and clicking a section jumps directly to it. In wide windows, settings content expands up to 960 px with remaining space centered on the sides; in narrow windows, it fills the available width.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="../../docs/images/guide/settings-en-dark.png">
<img src="../../docs/images/guide/settings-en-light.png" alt="Settings page: the left sidebar lists Language and appearance, Startup and tray, Keyboard shortcuts, Permissions, Animations, Data and history, and Rules, while the right pane displays Language and appearance options including Display language, Theme, and Navigation position">
</picture>

The Processes, Services, Startup, and Connections lists each remember their sort column and direction; views, common filters, navigation layout, refresh intervals, and other preferences are also saved automatically.

If the settings file remains locked at startup, Argus leaves the existing file untouched and runs with default settings; once the lock is released, restart Argus to restore your settings. For paused features and wait times, see [Known issues](../known-issues.md).

## Kernel Sensors

The **Kernel sensors** toggle under **Permissions** is off by default and available on x64 systems only. When enabled manually, Argus uses the PawnIO driver, which you install manually, to read internal processor, motherboard, and select integrated GPU sensors. For prerequisites, installing PawnIO, troubleshooting, and disabling, see [Kernel sensors](settings/kernel-sensors.md).

