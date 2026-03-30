import { useEffect, useRef } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { WebLinksAddon } from "@xterm/addon-web-links";
import { spawn } from "tauri-pty";
import { platform } from "@tauri-apps/plugin-os";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useTerminalStore } from "@/stores/terminal.store";
import { appendChunk } from "@/stores/session.store";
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
    let pty: ReturnType<typeof spawn> | null = null;
    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let term: Terminal | null = null;
    let fitAddon: FitAddon | null = null;
    let webLinksAddon: WebLinksAddon | null = null;

    // Wait for the container to have real dimensions before initializing
    function tryInit() {
      if (isCleanedUp) return;
      if (container.clientWidth < 100 || container.clientHeight < 50) {
        requestAnimationFrame(tryInit);
        return;
      }
      // Wait one more frame for the layout to fully settle
      requestAnimationFrame(() => {
        if (!isCleanedUp) init();
      });
    }

    function init() {
      if (isCleanedUp) return;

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

      // Spawn PTY with correct dimensions
      const localTerm = term;
      const localFitAddon = fitAddon;

      (async () => {
        const os = await platform();
        const shell = os === "windows" ? "powershell.exe" : "/bin/zsh";

        if (isCleanedUp) return;

        pty = spawn(shell, [], {
          cwd: projectPath,
          cols: localTerm.cols,
          rows: localTerm.rows,
          env: { TERM: "xterm-256color" },
        });

        pty.onData((data: unknown) => {
          localTerm.write(data as string);
          appendChunk(data as string);
        });

        pty.onExit(() => {
          localTerm.write("\r\n[Process exited]\r\n");
          markTabDead(tabId);
        });

        localTerm.onData((data: string) => {
          pty?.write(data);
        });

        if (initialCommand) {
          setTimeout(() => {
            pty?.write(initialCommand + "\n");
          }, 500);
        }

        localTerm.onResize(({ cols, rows }: { cols: number; rows: number }) => {
          pty?.resize(cols, rows);
        });

        // Re-fit after layout fully settles (panel animation, split resize)
        setTimeout(() => {
          if (!isCleanedUp) localFitAddon.fit();
        }, 300);
      })();

      // Resize observer — only fit when dimensions actually change
      let lastWidth = container.clientWidth;
      let lastHeight = container.clientHeight;
      resizeObserver = new ResizeObserver(() => {
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (w === lastWidth && h === lastHeight) return;
        if (w < 50 || h < 50) return;
        lastWidth = w;
        lastHeight = h;
        if (resizeTimer) clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          localFitAddon.fit();
        }, 100);
      });
      resizeObserver.observe(container);
    }

    tryInit();

    return () => {
      isCleanedUp = true;
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeObserver?.disconnect();
      if (pty) pty.kill();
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
