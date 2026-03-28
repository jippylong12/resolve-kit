import { vi } from "vitest";

const mockTerminal = {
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

export const Terminal = vi.fn(() => mockTerminal);
export { mockTerminal };
