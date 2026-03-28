import { ProjectCard } from "./ProjectCard";
import type { ProjectRow } from "@/types/github";

interface ProjectGridProps {
  projects: ProjectRow[];
  onRemove: (id: string) => void;
}

export function ProjectGrid({ projects, onRemove }: ProjectGridProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
      {projects.map((project) => (
        <ProjectCard key={project.id} project={project} onRemove={onRemove} />
      ))}
    </div>
  );
}
