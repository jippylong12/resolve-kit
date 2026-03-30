import { render, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// JSDOM doesn't support canvas (xterm.js needs it) or real element dimensions.
// Patch at prototype level so tryInit's dimension check passes.
const origClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");
const origClientHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientHeight");

beforeEach(() => {
  Object.defineProperty(HTMLElement.prototype, "clientWidth", { value: 800, configurable: true });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", { value: 400, configurable: true });
  // Make requestAnimationFrame synchronous
  vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((cb) => { cb(0); return 0; });
});
afterEach(() => {
  if (origClientWidth) Object.defineProperty(HTMLElement.prototype, "clientWidth", origClientWidth);
  if (origClientHeight) Object.defineProperty(HTMLElement.prototype, "clientHeight", origClientHeight);
  vi.restoreAllMocks();
});

// Mock pty-registry
const mockCreatePty = vi.fn().mockResolvedValue(undefined);
const mockAttachPty = vi.fn();
const mockDetachPty = vi.fn();
const mockHasPty = vi.fn().mockReturnValue(false);
const mockSendInitialCommand = vi.fn();

vi.mock("../../../lib/pty-registry", () => ({
  createPty: (...args: unknown[]) => mockCreatePty(...args),
  attachPty: (...args: unknown[]) => mockAttachPty(...args),
  detachPty: (...args: unknown[]) => mockDetachPty(...args),
  hasPty: (...args: unknown[]) => mockHasPty(...args),
  sendInitialCommand: (...args: unknown[]) => mockSendInitialCommand(...args),
}));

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
vi.mock("@tauri-apps/plugin-opener", () => ({
  openUrl: vi.fn(),
}));
vi.mock("@xterm/xterm/css/xterm.css", () => ({}));

const mockMarkTabDead = vi.fn();
vi.mock("../../../stores/terminal.store", () => ({
  useTerminalStore: vi.fn(
    (selector: (s: { markTabDead: typeof mockMarkTabDead }) => unknown) =>
      selector({ markTabDead: mockMarkTabDead })
  ),
}));

import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { WebLinksAddon } from "@xterm/addon-web-links";
import { TerminalPane } from "../TerminalPane";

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

/** Flush all pending microtasks and timers */
async function flushAsync() {
  for (let i = 0; i < 5; i++) {
    await Promise.resolve();
  }
}

describe("TerminalPane", () => {
  let mockTerminal: ReturnType<typeof makeMockTerminal>;
  const mockWrite = vi.fn();
  const mockResize = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockTerminal = makeMockTerminal();
    mockHasPty.mockReturnValue(false);

    (Terminal as unknown as ReturnType<typeof vi.fn>).mockImplementation(function (this: unknown) {
      return mockTerminal;
    });

    mockAttachPty.mockReturnValue({
      buffer: "",
      dead: false,
      write: mockWrite,
      resize: mockResize,
    });
  });

  it("renders a container div", () => {
    const { container } = render(
      <TerminalPane tabId="tab-1" projectPath="/projects/foo" isActive={true} />
    );
    expect(container.querySelector("div")).toBeTruthy();
  });

  it("creates a new PTY via registry when none exists", async () => {
    mockHasPty.mockReturnValue(false);

    await act(async () => {
      render(
        <TerminalPane tabId="tab-1" projectPath="/projects/foo" isActive={true} />,
      );
      await flushAsync();
    });

    expect(mockCreatePty).toHaveBeenCalledWith("tab-1", "/projects/foo", 80, 24);
  });

  it("skips createPty when PTY already exists in registry", async () => {
    mockHasPty.mockReturnValue(true);

    await act(async () => {
      render(
        <TerminalPane tabId="tab-1" projectPath="/projects/foo" isActive={true} />,
      );
      await flushAsync();
    });

    expect(mockCreatePty).not.toHaveBeenCalled();
    expect(mockAttachPty).toHaveBeenCalledWith("tab-1", expect.any(Function), expect.any(Function));
  });

  it("replays buffer from registry on re-attach", async () => {
    mockHasPty.mockReturnValue(true);
    mockAttachPty.mockReturnValue({
      buffer: "previous output\r\n",
      dead: false,
      write: mockWrite,
      resize: mockResize,
    });

    await act(async () => {
      render(
        <TerminalPane tabId="tab-1" projectPath="/projects/foo" isActive={true} />,
      );
      await flushAsync();
    });

    expect(mockTerminal.write).toHaveBeenCalledWith("previous output\r\n");
  });

  it("shows [Process exited] when re-attaching to dead PTY", async () => {
    mockHasPty.mockReturnValue(true);
    mockAttachPty.mockReturnValue({
      buffer: "some output",
      dead: true,
      write: mockWrite,
      resize: mockResize,
    });

    await act(async () => {
      render(
        <TerminalPane tabId="tab-1" projectPath="/projects/foo" isActive={true} />,
      );
      await flushAsync();
    });

    expect(mockMarkTabDead).toHaveBeenCalledWith("tab-1");
  });

  it("sends initial command via registry (once only)", async () => {
    await act(async () => {
      render(
        <TerminalPane tabId="tab-1" projectPath="/projects/foo" isActive={true} initialCommand="claude --name test" />,
      );
      await flushAsync();
    });

    expect(mockSendInitialCommand).toHaveBeenCalledWith("tab-1", "claude --name test");
  });

  it("cleanup calls detachPty (not kill) and disposes xterm UI", async () => {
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

    let unmount: () => void;
    await act(async () => {
      const result = render(
        <TerminalPane tabId="tab-1" projectPath="/projects/foo" isActive={true} />,
      );
      unmount = result.unmount;
      await flushAsync();
    });

    act(() => {
      unmount!();
    });

    expect(mockDetachPty).toHaveBeenCalledWith("tab-1");
    expect(fitAddonInstance).not.toBeNull();
    expect(fitAddonInstance!.dispose).toHaveBeenCalled();
    expect(webLinksAddonInstance).not.toBeNull();
    expect(webLinksAddonInstance!.dispose).toHaveBeenCalled();
    expect(mockTerminal.dispose).toHaveBeenCalled();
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
