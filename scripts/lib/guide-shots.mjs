// The user guide's screenshots (docs/images/guide/): the steps that take them
// from a test instance with the README's sample desktop. Each capture is saved
// as <name>-light.png and <name>-dark.png.

// Microsoft Edge (PID 9220 in the sample desktop) as the details pane shows it.
const edge = {
  pid: 9220,
  accessible: true,
  commandLine: '"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe" --profile-directory=Default',
  user: "CONTOSO\\user",
  integrity: "medium",
  elevated: false,
  architecture: "x64",
  priorityClass: "normal",
  version: {
    description: "Microsoft Edge",
    company: "Microsoft Corporation",
    productName: "Microsoft Edge",
    fileVersion: "131.0.2903.70",
  },
};

// The README's sample desktop with the readings the details pane shows for
// Microsoft Edge that the sample lacks: its children, how long it has run and
// its I/O and memory priorities.
export function guideFixture(fixture) {
  const { processes, timestamp } = fixture.snapshot;
  const row = processes.find((p) => p.pid === edge.pid);
  Object.assign(row, {
    children: processes.filter((p) => p.ppid === edge.pid).length,
    runtime: timestamp - row.createTime,
    ioPriority: "normal",
    memoryPriority: "normal",
  });
  return fixture;
}

export function guideStepsFor(language = "en-US") {
  return {
    about:
      "Screenshots for the user guide (`scripts/guide-shots.mjs`): at 1280 × 800 on the README's sample desktop, in order the process tree (Windows Explorer expanded and Microsoft Edge selected), the CPU overview of the Performance page, and the Services, Startup, Connections, History and Settings pages, then the tray quick panel and the desktop monitor.",
    window: [1280, 800],
    steps: [
      // The navigation bar on top and the README's columns, which fit beside the details pane.
      {
        control: {
          page: "processes",
          view: "tree",
          navPosition: "top",
          details: true,
          sort: "name",
          pointerOutside: true,
          preference: {
            processColumns: {
              selected: ["name", "pid", "cpu", "mem", "diskRead", "diskWrite", "net", "gpu"],
              overrides: { name: 304 },
            },
          },
          data: { "details:9220:1792249516547": edge },
        },
        wait: 1500,
      },
      // Rows by name: Windows Explorer is row 5, and Microsoft Edge is its 5th child.
      { control: { foldRow: 5 }, wait: 600 },
      { control: { selectRow: 10 }, wait: 1200, capture: "processes" },
      { control: { page: "performance" }, wait: 1200, capture: "performance" },
      { control: { page: "services" }, wait: 1000, capture: "services" },
      { control: { page: "startup" }, wait: 1000, capture: "startup" },
      { control: { page: "network" }, wait: 1500, capture: "connections" },
      { control: { page: "history" }, wait: 1500, capture: "history" },
      { control: { page: "settings" }, wait: 1000, capture: "settings" },
      { control: { trayFlyout: "panel" }, wait: 900, captureFlyout: "tray-panel" },
      { control: { trayFlyout: "close" }, wait: 500 },
      {
        control: { desktopMonitor: { enabled: true } },
        wait: 1800,
        captureWindow: {
          name: "desktop-monitor",
          class: "Zed::Window",
          title: "Desktop monitor",
        },
      },
    ],
  };
}

export const guideSteps = guideStepsFor("en-US");
