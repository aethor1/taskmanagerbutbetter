# Kernel sensors

This page describes the **Kernel sensors** switch in the **Permissions** section on the Settings page: the welcome guide step, installing the PawnIO driver manually, troubleshooting, sensor readings, turning off and uninstalling, and Comet Lake integrated graphics readings.

Kernel sensors are available on x64 systems only; ARM64 systems hide both this onboarding step and the setting.

## Welcome guide

The welcome guide offers a **Kernel sensors** step right after setting up the privileged service. Click **Set up service** to return to the previous step, or click **Next** to skip. The welcome guide and Settings page share progress and error messages, and the guide can be reopened from the [About](../README.md#about) page.

## Installing PawnIO

Argus does not download or install PawnIO. Install the signed PawnIO driver yourself from the [PawnIO project](https://pawnio.eu/) (version 2.2.0 or later), using the installer you have obtained and verified yourself. Argus ships the collection modules it needs, so once the driver is installed and running they work without any further download.

> [!IMPORTANT]
> Install or update and start the Argus privileged service before turning the switch on. Installing PawnIO requires administrator permission; the Argus interface keeps its existing permissions. Close other hardware monitoring programs that use PawnIO before upgrading or reinstalling the driver.

## Switch

The **Permissions** section provides the **Kernel sensors** switch, off by default. When turned on, Argus checks for PawnIO:

- If PawnIO is installed and running with a compatible version, Argus reuses it directly after verifying the device.
- If PawnIO is missing or older than 2.2.0, Argus displays the reason and leaves the switch off; install or update PawnIO manually and turn the switch on again.

Under standard permissions, the updated privileged service supplies the device version, so write permissions on the driver storage directory do not block enabling the switch. Loading the driver still requires secure permissions on the files and parent directories; if a permission notice appears, an administrator must inspect those directories. Argus leaves system directory permissions unchanged.

Argus verifies both the service and device state before saving the enabled setting. If system policy blocks the driver, Argus displays the reason and leaves the switch off.

## Troubleshooting the driver and device

When the PawnIO device is in an abnormal state, resolve it as follows:

- If the device is disabled in Windows, enable it in Device Manager first, then retry.
- If the device configuration is marked pending restart, restart Windows and turn the switch on again.
- If the device was deleted (for example, uninstalled in Device Manager) while the driver remains installed, the driver cannot load and Kernel sensors reports the driver as unavailable. Uninstall PawnIO through Windows Apps settings and install it again manually.
- If an older PawnIO version (before 2.0) is installed, uninstall it through Windows Apps settings and install the current version.

## Sensor readings

On the Performance page's CPU view, the **Internal sensors** card groups readings under Power and limits, Voltage and current, Clocks, and Temperatures, while the **Per-core readings** card displays each physical core's temperature, effective clock, power, VID, and average active time.

Platform-specific readings and labels:

- On Ryzen 7000/9000, SVI3 core supply voltage and VID are labeled separately.
- On Intel, PL1/PL2, thermal headroom, Ring clock, and limit status are reported, with active status separated from hardware history.
- Windows idle states and AMD SMU residency percentages are labeled separately.
- Supported motherboards also display fan channel speeds along with matched power rails, motherboard, and VRM temperatures.

For supported hardware, see [Consumer hardware compatibility](../hardware-data.md#consumer-hardware-compatibility).

## Turning off and uninstalling

Turning the switch off stops Argus from requesting kernel readings while built-in Windows collection continues; the service releases the module after 65 seconds without reads.

Turning off the switch or uninstalling Argus does not uninstall the shared PawnIO driver. It can be uninstalled separately through Windows Apps settings.

## Comet Lake integrated graphics

Temperature, clock, VID, GT/media activity, and limit status for Comet Lake S/H integrated graphics are controlled by this same switch, with readings shown on the corresponding GPU page where VID indicates requested voltage. The GPU page shows kernel sensor status and explains when sensors are disabled or fail to read.

Core clock and shared logic clock show raw values directly, including valid 0 MHz readings; minimum and maximum operating frequencies represent capability bounds and are listed separately. Shared memory clock is derived from controller configuration using the nominal reference, with DDR data rate at roughly twice that figure.

Integrated GPU RAPL power prefers valid PP1 energy deltas read directly by the service, falling back to Windows counters when unavailable, and is not duplicated on the CPU page.

Installing a newer version of Argus refreshes an already installed privileged service; systems without the service still need to install it first.
