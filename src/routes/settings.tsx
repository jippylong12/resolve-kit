import { Badge } from "../components/ui/badge";
import { useCliStore } from "../stores/cli.store";

function StatusDot({ found }: { found: boolean }) {
  return (
    <span
      className={`inline-block w-2 h-2 rounded-full ${found ? "bg-success" : "bg-error"}`}
      aria-hidden="true"
    />
  );
}

export default function SettingsPage() {
  const { gh, claude } = useCliStore();

  return (
    <div className="max-w-2xl">
      <h1 className="text-xl font-semibold text-white mb-6">Settings</h1>

      <section>
        <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wide mb-3">
          CLI Status
        </h2>
        <div className="bg-slate-800 rounded-lg divide-y divide-white/5">
          {/* GitHub CLI */}
          <div className="flex items-center gap-3 px-4 py-3">
            <StatusDot found={gh?.found ?? false} />
            <span className="text-sm text-white flex-1">GitHub CLI</span>
            {gh?.found ? (
              <Badge variant="secondary" className="font-mono text-xs">
                {gh.path}
              </Badge>
            ) : (
              <a
                href="https://cli.github.com/"
                target="_blank"
                rel="noreferrer"
                className="text-xs text-accent hover:underline"
              >
                Not found — Install
              </a>
            )}
          </div>
          {/* Claude CLI */}
          <div className="flex items-center gap-3 px-4 py-3">
            <StatusDot found={claude?.found ?? false} />
            <span className="text-sm text-white flex-1">Claude CLI</span>
            {claude?.found ? (
              <Badge variant="secondary" className="font-mono text-xs">
                {claude.path}
              </Badge>
            ) : (
              <a
                href="https://claude.ai/download"
                target="_blank"
                rel="noreferrer"
                className="text-xs text-slate-400 hover:underline"
              >
                Not found — optional
              </a>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
