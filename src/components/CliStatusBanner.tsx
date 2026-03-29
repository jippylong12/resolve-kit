import { AlertTriangle, Info, X } from "lucide-react";
import { useCliStore } from "../stores/cli.store";

export function CliStatusBanner() {
  const {
    gh,
    claude,
    loading,
    ghBannerDismissed,
    claudeBannerDismissed,
    dismissGhBanner,
    dismissClaudeBanner,
  } = useCliStore();

  if (loading) {
    return (
      <div className="px-4 py-2 text-sm text-muted-foreground bg-card border-b border-border">
        Checking CLI status...
      </div>
    );
  }

  const showGhBanner = gh && !gh.found && !ghBannerDismissed;
  const showClaudeBanner = claude && !claude.found && !claudeBannerDismissed;

  if (!showGhBanner && !showClaudeBanner) return null;

  return (
    <div className="flex flex-col gap-0">
      {showGhBanner && (
        <div
          role="alert"
          className="flex items-center gap-3 px-4 py-3 bg-amber-500/15 border-b border-amber-500/20"
        >
          <AlertTriangle size={16} className="text-amber-500 shrink-0" />
          <span className="text-sm text-amber-200 flex-1">
            GitHub CLI not found — install gh to enable all features.{" "}
            <a
              href="https://cli.github.com/"
              target="_blank"
              rel="noreferrer"
              className="underline hover:text-foreground"
            >
              View install guide
            </a>
          </span>
          <button
            onClick={dismissGhBanner}
            className="text-amber-400 hover:text-foreground transition-colors"
            aria-label="Dismiss GitHub CLI warning"
          >
            <X size={16} />
          </button>
        </div>
      )}
      {showClaudeBanner && (
        <div
          role="alert"
          className="flex items-center gap-3 px-4 py-3 bg-secondary border-b border-border"
        >
          <Info size={16} className="text-muted-foreground shrink-0" />
          <span className="text-sm text-muted-foreground flex-1">
            Claude CLI not found — optional, enables AI-powered session summaries.
          </span>
          <button
            onClick={dismissClaudeBanner}
            className="text-muted-foreground hover:text-foreground transition-colors"
            aria-label="Dismiss Claude CLI notice"
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
