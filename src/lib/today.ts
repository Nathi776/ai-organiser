export type Pick = {
  id: number;
  title: string;
  assigned_to: string | null;
  due_date: string | null;
  priority: string;
  score: number;
  reasons: string[];
};

type Row = {
  id: number; title: string; assigned_to: string | null; due_date: string | null;
  due_text?: string | null;
  priority: string; status: string;
};

const parse = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};

export function pickToday(rows: Row[], today: string, limit = 3): Pick[] {
  const picks: Pick[] = [];

  for (const r of rows) {
    if (r.status !== "open") continue;
    let score = 0;
    const reasons: string[] = [];

    if (r.due_date) {
      const days = Math.round((parse(r.due_date) - parse(today)) / 86400000);
      if (days < 0) {
        score += 100 + Math.min(-days, 30);
        reasons.push(`Overdue by ${-days} day${days === -1 ? "" : "s"}`);
      } else if (days === 0) {
        score += 90;
        reasons.push("Due today");
      } else if (days <= 3) {
        score += 60 - days * 5;
        reasons.push(`Due in ${days} day${days === 1 ? "" : "s"}`);
      } else if (days <= 7) {
        score += 30;
        reasons.push(`Due in ${days} days`);
      } else {
        score += 10;
        reasons.push(`Due in ${days} days`);
      }
    } else if (r.due_text?.trim()) {
      reasons.push(`Deadline not confirmed ("${r.due_text.trim()}")`);
    } else {
      reasons.push("No deadline set");
    }

    if (r.priority === "high") { score += 30; reasons.push("Marked high priority"); }
    else if (r.priority === "normal") score += 10;

    if (!r.assigned_to) reasons.push("Still needs an owner");

    picks.push({
      id: r.id, title: r.title, assigned_to: r.assigned_to,
      due_date: r.due_date, priority: r.priority, score, reasons,
    });
  }

  // Highest score first; ties broken by older task first
  return picks.sort((a, b) => b.score - a.score || a.id - b.id).slice(0, limit);
}