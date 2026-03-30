import { useState } from "react";
import { useNavigate } from "react-router";
import {
  DndContext, DragEndEvent, DragStartEvent, DragOverlay,
  closestCenter, PointerSensor, useSensor, useSensors
} from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import type { IssueRow } from "@/types/github";
import { parseLabels, relativeTime } from "@/types/github";

interface IssueKanbanProps {
  issues: IssueRow[];
  projectId: string;
}

function KanbanCard({ issue, projectId }: { issue: IssueRow; projectId: string }) {
  const navigate = useNavigate();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: issue.id });
  const labels = parseLabels(issue);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="bg-card border border-border rounded-md p-2 cursor-pointer hover:border-amber-500/30 transition-colors"
      onClick={() => navigate(`/projects/${projectId}/issues/${issue.number}/focus`)}
    >
      <p className="text-sm font-semibold mb-1 line-clamp-2">{issue.title}</p>
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">#{issue.number}</span>
        <span className="text-xs text-muted-foreground">{relativeTime(issue.updated_at)}</span>
      </div>
      {labels.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-1.5">
          {labels.slice(0, 2).map((label) => (
            <Badge
              key={label.name}
              variant="outline"
              className="text-[10px] px-1 py-0"
              style={{
                borderColor: `${label.color}40`,
                color: label.color,
                backgroundColor: `${label.color}15`,
              }}
            >
              {label.name}
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}

export function IssueKanban({ issues, projectId }: IssueKanbanProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  const openIssues = issues.filter((i) => i.state === "OPEN");
  const closedIssues = issues.filter((i) => i.state === "CLOSED");

  const columns = [
    { id: "OPEN", label: `Open (${openIssues.length})`, issues: openIssues },
    { id: "CLOSED", label: `Closed (${closedIssues.length})`, issues: closedIssues },
  ];

  const activeIssue = activeId ? issues.find((i) => i.id === activeId) : null;

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  const handleDragEnd = (_event: DragEndEvent) => {
    setActiveId(null);
    // Phase 2: visual-only drag — no GitHub API call to change state
    toast.info("Drag to reorder view — state changes coming in a future update");
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex gap-6 h-full overflow-x-auto pb-4">
        {columns.map((column) => (
          <div key={column.id} className="flex flex-col min-w-[280px]">
            <div className="flex items-center justify-between px-3 py-3 text-sm font-semibold border-b border-border">
              <span>{column.label}</span>
            </div>
            <SortableContext items={column.issues.map((i) => i.id)} strategy={verticalListSortingStrategy}>
              <ScrollArea className="flex-1 mt-2">
                <div className="space-y-2 px-1">
                  {column.issues.map((issue) => (
                    <KanbanCard key={issue.id} issue={issue} projectId={projectId} />
                  ))}
                  {column.issues.length === 0 && (
                    <p className="text-xs text-muted-foreground text-center py-8">No issues</p>
                  )}
                </div>
              </ScrollArea>
            </SortableContext>
          </div>
        ))}
      </div>
      <DragOverlay>
        {activeIssue && (
          <div className="bg-card border border-amber-500/50 rounded-md p-2 shadow-xl scale-105 w-[280px]">
            <p className="text-sm font-semibold line-clamp-2">{activeIssue.title}</p>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
