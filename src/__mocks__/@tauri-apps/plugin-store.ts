import { vi } from "vitest";

const storeMock = {
  get: vi.fn().mockResolvedValue(null),
  set: vi.fn().mockResolvedValue(undefined),
  save: vi.fn().mockResolvedValue(undefined),
};

export const load = vi.fn().mockResolvedValue(storeMock);
