import { useParams } from "react-router";
import { FocusWorkspace } from "@/components/workspace/FocusWorkspace";
import { useProjectsStore } from "@/stores/projects.store";

export default function FocusPage() {
  const { projectId, issueNumber } = useParams<{ projectId: string; issueNumber: string }>();
  const number = parseInt(issueNumber ?? "0", 10);

  const { projects } = useProjectsStore();
  const project = projects.find((p) => p.id === projectId);
  const projectPath = project?.local_path ?? "";

  // Derive repoSlug from project's github_url (e.g. "https://github.com/owner/repo" -> "owner/repo")
  const repoSlug = project?.github_url
    ? project.github_url.replace("https://github.com/", "")
    : "";

  if (!projectId || !number) return null;

  return (
    <div className="-mx-8 -my-8 h-[calc(100vh-0px)] flex flex-col">
      <FocusWorkspace
        issueId={`${projectId}-${number}`}
        issueNumber={number}
        projectId={projectId}
        projectPath={projectPath}
        repoSlug={repoSlug}
      />
    </div>
  );
}
