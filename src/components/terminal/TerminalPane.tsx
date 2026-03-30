import { useEffect, useRef } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { WebLinksAddon } from "@xterm/addon-web-links";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useTerminalStore } from "@/stores/terminal.store";
import {
  createPty,
  attachPty,
  detachPty,
  hasPty,
  sendInitialCommand,
} from "@/lib/pty-registry";
import "@xterm/xterm/css/xterm.css";

interface TerminalPaneProps {
  tabId: string;
  projectPath: string;
  isActive: boolean;
  initialCommand?: string;
}

export function TerminalPane({ tabId, projectPath, isActive, initialCommand }: TerminalPaneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const markTabDead = useTerminalStore((s) => s.markTabDead);

  useEffect(() => {
    if (termRef.current) return;

    const container = containerRef.current;
    if (!container) return;

    let isCleanedUp = false;
    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let term: Terminal | null = null;
    let fitAddon: FitAddon | null = null;
    let webLinksAddon: WebLinksAddon | null = null;

    function tryInit() {
      if (isCleanedUp || !container) return;
      if (container.clientWidth < 100 || container.clientHeight < 50) {
        requestAnimationFrame(tryInit);
        return;
      }
      requestAnimationFrame(() => {
        if (!isCleanedUp) init();
      });
    }

    async function init() {
      if (isCleanedUp || !container) return;

      term = new Terminal({
        fontFamily: "JetBrains Mono, monospace",
        fontSize: 13,
        scrollback: 5000,
        convertEol: true,
      });

      fitAddon = new FitAddon();
      webLinksAddon = new WebLinksAddon((_event, uri) => {
        openUrl(uri).catch(console.error);
      });

      term.loadAddon(fitAddon);
      term.loadAddon(webLinksAddon);
      term.open(container);
      fitAddon.fit();

      termRef.current = term;
      fitAddonRef.current = fitAddon;

      const localTerm = term;
      const localFitAddon = fitAddon;

      // Check if PTY already exists (re-attach after navigation)
      const existingPty = hasPty(tabId);

      if (!existingPty) {
        // First time — create a new PTY
        if (isCleanedUp) return;
        await createPty(tabId, projectPath, localTerm.cols, localTerm.rows);
      }

      if (isCleanedUp) return;

      // Attach to the PTY (new or existing)
      const handle = attachPty(
        tabId,
        (data: string) => localTerm.write(data),
        () => {
          localTerm.write("\r\n[Process exited]\r\n");
          markTabDead(tabId);
        },
      );

      if (!handle) return;

      // Replay buffered output from when terminal was detached
      if (handle.buffer) {
        localTerm.write(handle.buffer);
      }

      // If PTY already exited while detached, show that
      if (handle.dead) {
        localTerm.write("\r\n[Process exited]\r\n");
        markTabDead(tabId);
      }

      // Forward terminal input to PTY
      localTerm.onData((data: string) => {
        handle.write(data);
      });

      // Forward resize events
      localTerm.onResize(({ cols, rows }: { cols: number; rows: number }) => {
        handle.resize(cols, rows);
      });

      // Send initial command (only fires once per PTY, no-op on re-attach)
      if (initialCommand) {
        sendInitialCommand(tabId, initialCommand);
      }

      // Re-fit after layout settles
      setTimeout(() => {
        if (!isCleanedUp) localFitAddon.fit();
      }, 300);

      // Resize observer
      const el = container;
      let lastWidth = el.clientWidth;
      let lastHeight = el.clientHeight;
      resizeObserver = new ResizeObserver(() => {
        const w = el.clientWidth;
        const h = el.clientHeight;
        if (w === lastWidth && h === lastHeight) return;
        if (w < 50 || h < 50) return;
        lastWidth = w;
        lastHeight = h;
        if (resizeTimer) clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          localFitAddon.fit();
        }, 100);
      });
      resizeObserver.observe(el);
    }

    tryInit();

    return () => {
      isCleanedUp = true;
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeObserver?.disconnect();
      // Detach from PTY — DON'T kill it. It keeps running in background.
      detachPty(tabId);
      // Dispose xterm.js UI only
      if (fitAddon) fitAddon.dispose();
      if (webLinksAddon) webLinksAddon.dispose();
      if (term) term.dispose();
      termRef.current = null;
      fitAddonRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-fit when switching to this tab
  useEffect(() => {
    if (isActive && fitAddonRef.current) {
      requestAnimationFrame(() => fitAddonRef.current?.fit());
    }
  }, [isActive]);

  return (
    <div
      ref={containerRef}
      className="h-full w-full"
      style={{ display: isActive ? "block" : "none" }}
    />
  );
}
