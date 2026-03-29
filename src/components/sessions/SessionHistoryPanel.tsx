import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { cmd } from "@/bindings";
import type { SessionRow } from "@/stores/session.store";
import { SessionCard } from "./SessionCard";
import { SessionSearchBar } from "./SessionSearchBar";

interface SessionHistoryPanelProps {
  issueId: string;
  issueNumber: number;
  repoSlug: string;
}

export function SessionHistoryPanel({ issueId, issueNumber, repoSlug }: SessionHistoryPanelProps) {
  const [keyword, setKeyword] = useState("");
  const [debouncedKeyword, setDebouncedKeyword] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedKeyword(keyword);
    }, 300);
    return () => clearTimeout(timer);
  }, [keyword]);

  const { data: sessions = [], isLoading } = useQuery<SessionRow[]>({
    queryKey: debouncedKeyword
      ? ["sessions", issueId, "search", debouncedKeyword]
      : ["sessions", issueId],
    queryFn: () =>
      debouncedKeyword
        ? cmd<SessionRow[]>("search_sessions", { issueId, keyword: debouncedKeyword })
        : cmd<SessionRow[]>("list_sessions", { issueId }),
  });

  return (
    <div className="flex flex-col gap-4">
      <SessionSearchBar value={keyword} onChange={setKeyword} />
      {isLoading && (
        <p className="text-muted-foreground text-sm">Loading sessions...</p>
      )}
      {!isLoading && sessions.length === 0 && (
        <p className="text-muted-foreground text-sm">No sessions recorded yet.</p>
      )}
      {sessions.map((session) => (
        <SessionCard
          key={session.id}
          session={session}
          issueNumber={issueNumber}
          repoSlug={repoSlug}
        />
      ))}
    </div>
  );
}
