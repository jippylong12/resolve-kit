import { vi } from "vitest";

const mockPty = {
  pid: 1234,
  process: "zsh",
  onData: vi.fn(),
  onExit: vi.fn(),
  write: vi.fn(),
  resize: vi.fn(),
  kill: vi.fn(),
};

export const spawn = vi.fn(() => mockPty);
export type IPty = typeof mockPty;
export { mockPty };
