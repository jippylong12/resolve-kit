import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { listen } from "@tauri-apps/api/event";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { commands } from "@/bindings";
import { unwrapOr } from "@/lib/utils-result";
import { useProjectsStore } from "@/stores/projects.store";
import { ProjectGrid } from "@/components/projects/ProjectGrid";
import { AddProjectModal } from "@/components/projects/AddProjectModal";

export default function ProjectsPage() {
  const [addOpen, setAddOpen] = useState(false);
  const { projects, setProjects } = useProjectsStore();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["projects"],
    queryFn: async () => unwrapOr(await commands.listProjects(), []),
    staleTime: 30_000,
  });

  useEffect(() => {
    if (data) setProjects(data);
  }, [data, setProjects]);

  // Re-fetch projects when background sync completes
  useEffect(() => {
    const unlisten = listen("sync-complete", () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    });
    return () => { unlisten.then((fn) => fn()); };
  }, [queryClient]);

  // Keyboard shortcut: N key opens Add Project modal
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "n" || e.key === "N") {
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
        setAddOpen(true);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const handleRemove = (id: string) => {
    setProjects(projects.filter((p) => p.id !== id));
    queryClient.invalidateQueries({ queryKey: ["projects"] });
  };

  const handleAddSuccess = () => {
    queryClient.invalidateQueries({ queryKey: ["projects"] });
  };

  if (isLoading) {
    return (
      <div className="p-8">
        <div className="h-6 w-32 bg-muted rounded animate-pulse mb-8" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-[160px] bg-muted rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-[28px] font-semibold leading-[1.2]">Projects</h1>
        <Button
          className="bg-amber-500 hover:bg-amber-600 text-black font-semibold"
          onClick={() => setAddOpen(true)}
        >
          <Plus className="h-4 w-4 mr-2" />
          Add Project
        </Button>
      </div>

      {/* Content */}
      {!projects || projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 gap-4">
          <h2 className="text-xl font-semibold">No projects yet</h2>
          <p className="text-sm text-muted-foreground">
            Add a GitHub project to start tracking issues.
          </p>
          <Button
            className="bg-amber-500 hover:bg-amber-600 text-black font-semibold mt-2"
            onClick={() => setAddOpen(true)}
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Project
          </Button>
        </div>
      ) : (
        <ProjectGrid projects={projects} onRemove={handleRemove} />
      )}

      <AddProjectModal
        open={addOpen}
        onOpenChange={setAddOpen}
        onSuccess={handleAddSuccess}
      />
    </div>
  );
}
