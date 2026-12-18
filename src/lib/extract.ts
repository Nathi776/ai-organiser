import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { ExtractionSchema } from "./schema";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const MODEL = process.env.GEMINI_MODEL ?? "gemini-2.5-flash";

const PROMPT = `Extract a short summary and the action items from the notes below.
Rules:
- Never guess. If the text doesn't say who will do a task, assigned_to is null.
  Someone saying a thing needs doing does NOT make them the owner.
- mentioned_by is who raised it, only if the text says so.
- Copy deadline wording exactly into due_text. Do not convert it to a date.
- source_quote must be copied word-for-word from the notes.
- "Someone should..." means no owner.
- Only include real action items, not discussion or background.`;

const norm = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();

export async function extract(notes: string) {
  const res = await ai.models.generateContent({
    model: MODEL,
    contents: `${PROMPT}\n\nNOTES:\n${notes}`,
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: z.toJSONSchema(ExtractionSchema),
      temperature: 0,
    },
  });

  const parsed = ExtractionSchema.parse(JSON.parse(res.text ?? "{}"));
  const haystack = norm(notes);

  // The code decides what's missing and whether quotes are real, not the model.
  const tasks = parsed.tasks.map((t) => ({
    ...t,
    quote_verified: haystack.includes(norm(t.source_quote)),
    needs: [
      ...(t.assigned_to ? [] : ["owner"]),
      ...(t.due_text ? [] : ["due_date"]),
    ],
  }));

  return { ...parsed, tasks };
}