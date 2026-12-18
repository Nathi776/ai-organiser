import { z } from "zod";

export const TaskSchema = z.object({
  title: z.string(),
  project: z.string().nullable(),
  assigned_to: z.string().nullable(),
  mentioned_by: z.string().nullable(),
  due_text: z.string().nullable(),
  source_quote: z.string(),
  priority: z.enum(["high", "normal", "low"]),
});

export const ExtractionSchema = z.object({
  summary: z.string(),
  tasks: z.array(TaskSchema),
});

export type Extraction = z.infer<typeof ExtractionSchema>;