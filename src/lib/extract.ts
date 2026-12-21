import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { ExtractionSchema } from "./schema";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const MODEL = process.env.GEMINI_MODEL ?? "gemini-2.5-flash";

const buildPrompt = (speaker?: string) => `Extract a short summary and the action items from the notes below.
Rules:
- Never guess. If the text doesn't say who will do a task, assigned_to is null.
  Someone saying a thing needs doing does NOT make them the owner.
- mentioned_by is who raised it, only if the text says so.
- due_text is only for a time expression ("Thursday", "the 30th", "end of month"), copied exactly. Do not convert it to a date.
  Words like "not urgent", "soon" or "at some point" are NOT deadlines: due_text is null. Put urgency in priority instead.
- If the speaker corrects themselves ("Wednesday, no wait, Thursday"), use the final version.
- Cancelled or dropped items ("scrap that") are not tasks.
- Personal reminders ("remind me to call my mom") ARE tasks.
- "I", "me" and "my" refer to the speaker. ${
  speaker
    ? `The speaker is ${speaker}, so tasks the speaker takes on have assigned_to "${speaker}".`
    : "The speaker's name is unknown, so tasks the speaker takes on have assigned_to null."
}
- source_quote must be copied word-for-word from the notes.
- "Someone should..." means no owner.
- Only include real action items, not discussion or background.`;

const norm = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();

export async function extract(notes: string, speaker?: string) {
  const res = await ai.models.generateContent({
    model: MODEL,
    contents: `${buildPrompt(speaker)}\n\nNOTES:\n${notes}`,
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