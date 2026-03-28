import { describe, it, expect, beforeEach } from "vitest";
import { useTerminalStore } from "../terminal.store";

describe("useTerminalStore", () => {
  beforeEach(() => {
    useTerminalStore.setState({ tabs: [], activeTabId: null });
  });

  it("has initial state: tabs === [], activeTabId === null", () => {
    const state = useTerminalStore.getState();
    expect(state.tabs).toEqual([]);
    expect(state.activeTabId).toBeNull();
  });

  describe("addTab", () => {
    it("increases tabs.length by 1", () => {
      const { addTab } = useTerminalStore.getState();
      addTab("/projects/foo");
      expect(useTerminalStore.getState().tabs).toHaveLength(1);
    });

    it("returns an id and sets it as activeTabId", () => {
      const { addTab } = useTerminalStore.getState();
      const id = addTab("/projects/foo");
      expect(id).toBeTruthy();
      expect(useTerminalStore.getState().activeTabId).toBe(id);
    });

    it("sets projectPath on the new tab", () => {
      const { addTab } = useTerminalStore.getState();
      const id = addTab("/projects/foo");
      const tab = useTerminalStore.getState().tabs.find((t) => t.id === id);
      expect(tab?.projectPath).toBe("/projects/foo");
    });

    it("sets isAlive: true on the new tab", () => {
      const { addTab } = useTerminalStore.getState();
      const id = addTab("/projects/foo");
      const tab = useTerminalStore.getState().tabs.find((t) => t.id === id);
      expect(tab?.isAlive).toBe(true);
    });

    it("calling addTab twice → tabs.length === 2, activeTabId === second tab's id", () => {
      const { addTab } = useTerminalStore.getState();
      addTab("/projects/foo");
      const secondId = addTab("/projects/bar");
      const state = useTerminalStore.getState();
      expect(state.tabs).toHaveLength(2);
      expect(state.activeTabId).toBe(secondId);
    });
  });

  describe("closeTab", () => {
    it("removes the tab from tabs[]", () => {
      useTerminalStore.getState().addTab("/projects/foo");
      const { tabs } = useTerminalStore.getState();
      const tabId = tabs[0].id;
      useTerminalStore.getState().closeTab(tabId);
      expect(useTerminalStore.getState().tabs.find((t) => t.id === tabId)).toBeUndefined();
    });

    it("if closed tab was active, activeTabId becomes the last remaining tab's id", () => {
      useTerminalStore.getState().addTab("/projects/foo");
      const firstId = useTerminalStore.getState().tabs[0].id;
      useTerminalStore.getState().addTab("/projects/bar");
      const secondId = useTerminalStore.getState().tabs[1].id;
      // Second is now active; close it → first becomes active
      useTerminalStore.getState().closeTab(secondId);
      expect(useTerminalStore.getState().activeTabId).toBe(firstId);
    });

    it("closing non-active tab does not change activeTabId", () => {
      useTerminalStore.getState().addTab("/projects/foo");
      const firstId = useTerminalStore.getState().tabs[0].id;
      useTerminalStore.getState().addTab("/projects/bar");
      const secondId = useTerminalStore.getState().tabs[1].id;
      // second is active; close first → active stays as second
      useTerminalStore.getState().closeTab(firstId);
      expect(useTerminalStore.getState().activeTabId).toBe(secondId);
    });

    it("closing the only tab → tabs === [], activeTabId === null", () => {
      const { addTab } = useTerminalStore.getState();
      const id = addTab("/projects/foo");
      useTerminalStore.getState().closeTab(id);
      const state = useTerminalStore.getState();
      expect(state.tabs).toEqual([]);
      expect(state.activeTabId).toBeNull();
    });
  });

  describe("setActiveTab", () => {
    it("sets activeTabId to the provided id", () => {
      useTerminalStore.getState().addTab("/projects/foo");
      useTerminalStore.getState().addTab("/projects/bar");
      const firstId = useTerminalStore.getState().tabs[0].id;
      useTerminalStore.getState().setActiveTab(firstId);
      expect(useTerminalStore.getState().activeTabId).toBe(firstId);
    });
  });

  describe("markTabDead", () => {
    it("sets isAlive: false on the tab", () => {
      const { addTab } = useTerminalStore.getState();
      const id = addTab("/projects/foo");
      useTerminalStore.getState().markTabDead(id);
      const tab = useTerminalStore.getState().tabs.find((t) => t.id === id);
      expect(tab?.isAlive).toBe(false);
    });

    it("does NOT remove the tab from tabs[]", () => {
      const { addTab } = useTerminalStore.getState();
      const id = addTab("/projects/foo");
      useTerminalStore.getState().markTabDead(id);
      const tab = useTerminalStore.getState().tabs.find((t) => t.id === id);
      expect(tab).toBeDefined();
    });
  });
});
