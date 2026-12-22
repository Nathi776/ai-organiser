export type Candidate = { date: string; label: string; hint?: string };

export type Task = {
  id: number;
  title: string;
  project: string | null;
  assigned_to: string | null;
  mentioned_by: string | null;
  due_text: string | null;
  due_date: string | null;
  source_quote: string;
  quote_verified: number;
  status: "open" | "done";
  note_date: string;
  candidates: Candidate[];
  priority: "high" | "normal" | "low";
};
