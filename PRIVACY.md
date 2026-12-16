# Privacy policy

Argus makes no network connections. Everything stays local: the program has no update checks, no downloads, no telemetry, no crash reporting, and no remote services, and it never sends anything to any server.

## What Argus processes

Argus reads information about processes, hardware, network connections, and resource usage on this computer so that it can show it to you. This data is handled only in memory and in files on this computer:

- **Settings and interface preferences** are stored in `%APPDATA%\dev.argus.taskmanager`.
- **History records** (kept for 30 days by default) are stored in `%LOCALAPPDATA%\dev.argus.taskmanager\history`; the location can be changed in Settings.
- **Diagnostic logs** are stored in `%LOCALAPPDATA%\dev.argus.taskmanager\logs\diagnostics`. They hold system and hardware information and the paths involved in failures, which can include user directory names. They are never sent anywhere automatically.

Argus does not upload process lists, command lines, account names, file contents, or history, and it has no advertising trackers or usage telemetry.

## Optional components

Kernel sensors use the PawnIO driver, which you install yourself. Argus does not download or install it, and never contacts the PawnIO project.

## Sharing data on your own initiative

Nothing leaves this computer unless you copy it out yourself, for example by attaching a log or the text from **Copy diagnostic info** to a bug report. Logs may contain system and hardware information and paths involved in failures, including user directory names; review and remove sensitive content before sharing. Anything you post publicly can be viewed by others.

## Changes

If a future version adds any network feature, it must be off by default and this policy must be updated in the same change.
