# Security policy

## Supported versions

Security fixes are made only in the latest version. Older versions are not updated separately.

## Reporting a vulnerability

Report security vulnerabilities privately to the maintainers of this repository, using private vulnerability reporting on the repository's **Security** tab, and do not open a public issue.

A report should include as much of the following as possible.

- The affected Argus version and Windows version (the version number shown by `winver`);
- The conditions an attacker needs, such as a standard user on the machine, another Windows account, or a low-integrity process;
- Reproduction steps or proof-of-concept code;
- The possible impact.

Please keep the report confidential until a fix is released.

## Areas of particular interest

The following components cross privilege boundaries, and reports about them are handled first:

- **Privileged service** (`crates/argus-service`): runs as LocalSystem and performs fixed administrative operations for one authorized Windows account over a local named pipe. Any issue that lets an unauthorized account, a low-integrity process, or another program use it to gain higher privileges, execute arbitrary code, or write arbitrary files is a vulnerability.
- **System Task Manager replacement** (`crates/argus-service/src/taskmgr`): takes over the launch entry point of `taskmgr.exe` through the Image File Execution Options (IFEO) `Debugger` value, and installs a launcher and a recovery program in a protected directory.
- **Administrator maintenance helpers**: helper programs that the privileged service and Task Manager replacement run with administrator permission during install, update, and uninstall.
- **Installer and uninstaller** (`packaging/windows/installer-hooks.nsh`).

## Out of scope

- Attacks that require administrator permission or physical access that the attacker already has.
- An authorized account performing the administrative operations the privileged service is designed to perform (such as ending processes and controlling services). The scope and boundaries of authorization are described in [Privileged service](../docs/architecture/privileged-service.md).
