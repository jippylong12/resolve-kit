import { useParams } from "react-router";
import { FocusWorkspace } from "@/components/workspace/FocusWorkspace";
import { useProjectsStore } from "@/stores/projects.store";

export default function FocusPage() {
  const { projectId, issueNumber } = useParams<{ projectId: string; issueNumber: string }>();
  const number = parseInt(issueNumber ?? "0", 10);

  const { projects } = useProjectsStore();
  const project = projects.find((p) => p.id === projectId);
  const projectPath = project?.local_path ?? "";

  // For forks: repoSlug = fork (for branches/PRs), upstreamSlug = parent (for issues/comments)
  const repoSlug = project?.github_url
    ? project.github_url.replace("https://github.com/", "")
    : "";
  const upstreamSlug = project?.upstream_url
    ? project.upstream_url.replace("https://github.com/", "")
    : "";
  const isFork = project?.is_fork ?? false;

  if (!projectId || !number) return null;

  return (
    <div className="-mx-8 -my-8 h-[calc(100vh-0px)] flex flex-col">
      <FocusWorkspace
        issueId={`${projectId}-${number}`}
        issueNumber={number}
        projectId={projectId}
        projectPath={projectPath}
        repoSlug={repoSlug}
        upstreamSlug={upstreamSlug}
        isFork={isFork}
      />
    </div>
  );
}
