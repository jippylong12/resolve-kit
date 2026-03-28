import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock tauri-plugin-store
vi.mock("@tauri-apps/plugin-store", () => ({
  load: vi.fn().mockResolvedValue({
    get: vi.fn().mockResolvedValue("dark"),
    set: vi.fn().mockResolvedValue(undefined),
    save: vi.fn().mockResolvedValue(undefined),
  }),
}));

import { useTheme } from "../useTheme";

describe("useTheme", () => {
  beforeEach(() => {
    // Reset to dark (default)
    document.documentElement.classList.add("dark");
  });

  it("returns dark as initial theme when html has .dark class", () => {
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe("dark");
  });

  it("toggles to light and removes .dark class", async () => {
    const { result } = renderHook(() => useTheme());
    await act(async () => {
      await result.current.toggle();
    });
    expect(result.current.theme).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("toggles back to dark and adds .dark class", async () => {
    document.documentElement.classList.remove("dark");
    const { result } = renderHook(() => useTheme());
    await act(async () => {
      await result.current.toggle();
    });
    expect(result.current.theme).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });
});
