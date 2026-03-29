import { useState, useEffect, useRef } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { IssueMarkdown } from "./IssueMarkdown";
import { commands } from "@/bindings";

interface CommentComposerProps {
  projectId: string;
  issueNumber: number;
}

export function CommentComposer({ projectId, issueNumber }: CommentComposerProps) {
  const [body, setBody] = useState("");
  const qc = useQueryClient();
  const containerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    function handleFocus() {
      containerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      textareaRef.current?.focus();
    }
    window.addEventListener("focus-comment-composer", handleFocus);
    return () => window.removeEventListener("focus-comment-composer", handleFocus);
  }, []);

  const mutation = useMutation({
    mutationFn: (text: string) => commands.postComment(projectId, issueNumber, text),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["comments", projectId, issueNumber] });
      setBody("");
      toast.success("Comment posted");
    },
    onError: () => {
      toast.error("Could not post comment — check your connection and try again");
    },
  });

  return (
    <div ref={containerRef} className="border-t border-border pt-4">
      <Tabs defaultValue="write">
        <TabsList className="mb-2">
          <TabsTrigger value="write">Write</TabsTrigger>
          <TabsTrigger value="preview" disabled={!body}>Preview</TabsTrigger>
        </TabsList>
        <TabsContent value="write">
          <Textarea
            ref={textareaRef}
            placeholder="Leave a comment..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="min-h-[100px] max-h-[300px] resize-y font-mono text-sm"
          />
        </TabsContent>
        <TabsContent value="preview">
          <div className="min-h-[100px] border border-border rounded-md p-3">
            {body ? (
              <IssueMarkdown body={body} />
            ) : (
              <p className="text-sm text-muted-foreground">Nothing to preview.</p>
            )}
          </div>
        </TabsContent>
      </Tabs>
      <div className="flex justify-end mt-3">
        <Button
          className="bg-amber-500 hover:bg-amber-600 text-black font-semibold"
          disabled={!body.trim() || mutation.isPending}
          onClick={() => mutation.mutate(body)}
        >
          {mutation.isPending ? (
            <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Posting...</>
          ) : (
            "Comment"
          )}
        </Button>
      </div>
    </div>
  );
}
