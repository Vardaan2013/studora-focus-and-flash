import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { StudyTask } from "./queries";

export function useToggleTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (task: Pick<StudyTask, "id" | "completed">) => {
      const completed = !task.completed;
      const { error } = await supabase
        .from("study_tasks")
        .update({ completed, completed_at: completed ? new Date().toISOString() : null })
        .eq("id", task.id);
      if (error) throw error;
      return completed;
    },
    onSuccess: (completed) => {
      qc.invalidateQueries({ queryKey: ["study_tasks"] });
      if (completed) toast.success("Nice work — task completed!");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
