# Installation

This page covers system requirements for Argus, the differences between the installed and portable versions, how to install, update, and uninstall Argus, and where data is stored.

## System requirements

Argus requires the following system and hardware environment:

- Operating system: Windows 10 22H2 (build 19045) or later, including Windows 11; supports both x64 and ARM64 architectures.
- Graphics: DirectX 11–capable graphics device and driver.

See [System compatibility](../guide/hardware-data.md#system-compatibility) for feature differences and permission requirements across Windows versions.

## Choosing a version

Argus can be built from source in two forms, an installer and a portable executable, both for x64 and ARM64 (see [Build and cache](../development/build.md)):

| Edition | Files | Highlights |
| --- | --- | --- |
| Installed (recommended) | `Argus_<version>_x64-setup.exe`, `Argus_<version>_arm64-setup.exe` | Installs to Program Files for all users |
| Portable | `Argus_<version>_x64.exe`, `Argus_<version>_arm64.exe` | Single executable that runs directly |

Both editions share the same settings and history data, so switching from the portable version to the installed version requires no reconfiguration. Compared with the installed version, the portable version lacks:

- Start menu shortcut and uninstall entry
- Automatic updates for the privileged service and Task Manager replacement when the installer is run again

> [!WARNING]
> Installing the privileged service when the portable executable is placed in a folder writable by standard users introduces a privilege-escalation risk via binary replacement. Use the installed version when you need the privileged service; see [Risks of the portable version](../guide/settings/permissions.md#risks-of-the-portable-version).

## Installing

Installing and upgrading require administrator approval. Follow these steps to install:

1. Run the installer and approve the Windows administrator prompt.
2. Confirm the install location on the setup page and click **Install**.
3. Once installation completes, click **Launch Argus**, or open Argus later from the Start menu.

When an older version is already installed, the setup page shows the version upgrade path and changes the button to **Upgrade**, updating in place without uninstalling first. Installing an older version over a newer one is not supported directly; uninstall the newer version first.

During a fresh install, if the chosen location is not on a local fixed drive or the folder permissions are unsafe, Setup explains why and lets you either install anyway or choose another folder.

## Updating

Argus never checks for or downloads updates by itself, because it makes no network connections. To update, build or obtain a new installer yourself and run it over the existing installation, or replace the portable executable.

## Uninstalling

Uninstall the installed version through the Windows apps list. The uninstaller's confirmation page offers an option to also delete application data.

> [!CAUTION]
> Deleted application data cannot be recovered. Back up the history folder first if you want to keep your usage history.

Follow these steps to uninstall:

1. Open **Settings → Apps → Installed apps** on Windows 11 (or **Settings → Apps → Apps & features** on Windows 10), find Argus, and select Uninstall.
2. On the uninstaller's confirmation page, choose whether to also delete application data, then confirm.

If the privileged service is installed, the uninstaller also asks whether to remove it; removing the service restores Windows Task Manager first.

The portable version has no uninstall entry — simply delete the executable. Settings and history data remain in the locations listed below and can be deleted manually.

## Data locations

Both the installed and portable versions store their data in the same folders:

| Data | Location |
| --- | --- |
| Settings and UI preferences | `%APPDATA%\dev.argus.taskmanager` |
| History records | `%LOCALAPPDATA%\dev.argus.taskmanager\history` (changeable in Settings) |
| Diagnostic logs | `%LOCALAPPDATA%\dev.argus.taskmanager\logs\diagnostics` |

You can open the diagnostic logs folder from the **About** page and attach the relevant logs when reporting an issue.
