import { render, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("tauri-pty");
vi.mock("@xterm/xterm");
vi.mock("@xterm/addon-fit", () => ({
  FitAddon: vi.fn(function (this: unknown) {
    return { fit: vi.fn(), dispose: vi.fn() };
  }),
}));
vi.mock("@xterm/addon-web-links", () => ({
  WebLinksAddon: vi.fn(function (this: unknown) {
    return { dispose: vi.fn() };
  }),
}));
vi.mock("@tauri-apps/plugin-os", () => ({
  platform: vi.fn().mockResolvedValue("macos"),
}));
vi.mock("@xterm/xterm/css/xterm.css", () => ({}));

const mockMarkTabDead = vi.fn();

vi.mock("../../../stores/terminal.store", () => ({
  useTerminalStore: vi.fn(
    (selector: (s: { markTabDead: typeof mockMarkTabDead }) => unknown) =>
      selector({ markTabDead: mockMarkTabDead })
  ),
}));

import { spawn } from "tauri-pty";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { WebLinksAddon } from "@xterm/addon-web-links";
import { TerminalPane } from "../TerminalPane";

// Build a fresh mockTerminal for each test
function makeMockTerminal() {
  return {
    cols: 80,
    rows: 24,
    open: vi.fn(),
    loadAddon: vi.fn(),
    onData: vi.fn(),
    onResize: vi.fn(),
    write: vi.fn(),
    dispose: vi.fn(),
    clear: vi.fn(),
  };
}

function makeMockPty() {
  return {
    pid: 1234,
    process: "zsh",
    onData: vi.fn(),
    onExit: vi.fn(),
    write: vi.fn(),
    resize: vi.fn(),
    kill: vi.fn(),
  };
}

describe("TerminalPane", () => {
  let mockTerminal: ReturnType<typeof makeMockTerminal>;
  let mockPty: ReturnType<typeof makeMockPty>;

  beforeEach(() => {
    vi.clearAllMocks();
    mockTerminal = makeMockTerminal();
    mockPty = makeMockPty();

    (Terminal as unknown as ReturnType<typeof vi.fn>).mockImplementation(function (this: unknown) {
      return mockTerminal;
    });
    (spawn as ReturnType<typeof vi.fn>).mockReturnValue(mockPty);
  });

  it("renders a container div", () => {
    const { container } = render(
      <TerminalPane tabId="tab-1" projectPath="/projects/foo" isActive={true} />
    );
    expect(container.querySelector("div")).toBeTruthy();
  });

  it("calls spawn with TERM=xterm-256color in env", async () => {
    await act(async () => {
      render(
        <TerminalPane tabId="tab-1" projectPath="/projects/foo" isActive={true} />
      );
    });
    expect(spawn).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(Array),
      expect.objectContaining({
        env: expect.objectContaining({ TERM: "xterm-256color" }),
      })
    );
  });

  it("opens terminal in container and loads addons", async () => {
    await act(async () => {
      render(
        <TerminalPane tabId="tab-1" projectPath="/projects/foo" isActive={true} />
      );
    });
    expect(mockTerminal.open).toHaveBeenCalled();
    expect(mockTerminal.loadAddon).toHaveBeenCalledTimes(2);
  });

  it("calls fitAddon.fit() on mount", async () => {
    let fitAddonInstance: { fit: ReturnType<typeof vi.fn>; dispose: ReturnType<typeof vi.fn> } | null = null;
    (FitAddon as ReturnType<typeof vi.fn>).mockImplementation(function (this: unknown) {
      fitAddonInstance = { fit: vi.fn(), dispose: vi.fn() };
      return fitAddonInstance;
    });

    await act(async () => {
      render(
        <TerminalPane tabId="tab-1" projectPath="/projects/foo" isActive={true} />
      );
    });
    expect((fitAddonInstance as { fit: ReturnType<typeof vi.fn> } | null)?.fit).toHaveBeenCalled();
  });

  it("wires pty.onData to terminal.write", async () => {
    await act(async () => {
      render(
        <TerminalPane tabId="tab-1" projectPath="/projects/foo" isActive={true} />
      );
    });
    expect(mockPty.onData).toHaveBeenCalled();
  });

  it("wires pty.onExit to call markTabDead", async () => {
    await act(async () => {
      render(
        <TerminalPane tabId="tab-1" projectPath="/projects/foo" isActive={true} />
      );
    });
    expect(mockPty.onExit).toHaveBeenCalled();

    // Simulate exit callback
    const exitCb = (mockPty.onExit as ReturnType<typeof vi.fn>).mock.calls[0][0] as () => void;
    exitCb();
    expect(mockMarkTabDead).toHaveBeenCalledWith("tab-1");
  });

  it("wires terminal.onData to pty.write", async () => {
    await act(async () => {
      render(
        <TerminalPane tabId="tab-1" projectPath="/projects/foo" isActive={true} />
      );
    });
    expect(mockTerminal.onData).toHaveBeenCalled();
  });

  it("wires terminal.onResize to pty.resize", async () => {
    await act(async () => {
      render(
        <TerminalPane tabId="tab-1" projectPath="/projects/foo" isActive={true} />
      );
    });
    expect(mockTerminal.onResize).toHaveBeenCalled();
  });

  it("cleanup calls pty.kill, addon.dispose, terminal.dispose in order", async () => {
    let fitAddonInstance: { fit: ReturnType<typeof vi.fn>; dispose: ReturnType<typeof vi.fn> } | null = null;
    let webLinksAddonInstance: { dispose: ReturnType<typeof vi.fn> } | null = null;

    (FitAddon as ReturnType<typeof vi.fn>).mockImplementation(function (this: unknown) {
      fitAddonInstance = { fit: vi.fn(), dispose: vi.fn() };
      return fitAddonInstance;
    });
    (WebLinksAddon as ReturnType<typeof vi.fn>).mockImplementation(function (this: unknown) {
      webLinksAddonInstance = { dispose: vi.fn() };
      return webLinksAddonInstance;
    });

    const callOrder: string[] = [];
    mockPty.kill.mockImplementation(() => callOrder.push("kill"));

    const { unmount } = render(
      <TerminalPane tabId="tab-1" projectPath="/projects/foo" isActive={true} />
    );

    // Wait for async spawn
    await act(async () => {
      await Promise.resolve();
    });

    fitAddonInstance!.dispose.mockImplementation(() => callOrder.push("fitAddon.dispose"));
    webLinksAddonInstance!.dispose.mockImplementation(() =>
      callOrder.push("webLinksAddon.dispose")
    );
    mockTerminal.dispose.mockImplementation(() => callOrder.push("terminal.dispose"));

    act(() => {
      unmount();
    });

    expect(callOrder).toEqual([
      "kill",
      "fitAddon.dispose",
      "webLinksAddon.dispose",
      "terminal.dispose",
    ]);
  });

  it("hides container when isActive is false", () => {
    const { container } = render(
      <TerminalPane tabId="tab-1" projectPath="/projects/foo" isActive={false} />
    );
    const div = container.querySelector<HTMLDivElement>("div");
    expect(div?.style.display).toBe("none");
  });

  it("shows container when isActive is true", () => {
    const { container } = render(
      <TerminalPane tabId="tab-1" projectPath="/projects/foo" isActive={true} />
    );
    const div = container.querySelector<HTMLDivElement>("div");
    expect(div?.style.display).not.toBe("none");
  });
});
