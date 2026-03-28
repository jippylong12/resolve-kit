import { Badge } from "@/components/ui/badge";
import { GitPullRequest } from "lucide-react";

// Phase 2: PR data is not fetched from GitHub yet — placeholder for Phase 5 wiring.
// This component accepts explicit PR data when available, renders nothing if empty.
interface PR {
  number: number;
  title: string;
  state: "open" | "merged" | "closed";
  url: string;
}

interface LinkedPRBadgesProps {
  prs?: PR[];
}

const PR_COLORS = {
  open: { bg: "#22C55E15", text: "#22C55E", border: "#22C55E40" },
  merged: { bg: "#A855F715", text: "#C084FC", border: "#A855F740" },
  closed: { bg: "#EF444415", text: "#EF4444", border: "#EF444440" },
};

export function LinkedPRBadges({ prs = [] }: LinkedPRBadgesProps) {
  if (prs.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1.5">
      {prs.map((pr) => {
        const colors = PR_COLORS[pr.state];
        return (
          <a
            key={pr.number}
            href={pr.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Badge
              variant="outline"
              className="gap-1 text-xs cursor-pointer"
              style={{
                backgroundColor: colors.bg,
                color: colors.text,
                borderColor: colors.border,
              }}
            >
              <GitPullRequest className="h-3 w-3" />
              #{pr.number}
            </Badge>
          </a>
        );
      })}
    </div>
  );
}
