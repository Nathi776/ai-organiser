import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { ExtractionSchema } from "./schema";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const MODEL = process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";

const buildPrompt = (speaker?: string) => `Extract a short summary and the action items from the notes below.
Rules:
- Never guess. If the text doesn't say who will do a task, assigned_to is null.
  Someone saying a thing needs doing does NOT make them the owner.
- mentioned_by is who raised it, only if the text says so.
- project is a client or project name only if the text names one; otherwise null.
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

async function generateWithRetry(
  args: Parameters<typeof ai.models.generateContent>[0]
) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await ai.models.generateContent(args);
    } catch (e) {
      // 503 = temporary "high demand": wait briefly and try again, up to 2 retries
      if ((e as { status?: number }).status === 503 && attempt < 2) {
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
        continue;
      }
      throw e;
    }
  }
}

export async function extract(notes: string, speaker?: string) {
  const res = await generateWithRetry({
    model: MODEL,
    contents: `${buildPrompt(speaker)}\n\nNOTES:\n${notes}`,
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: z.toJSONSchema(ExtractionSchema),
      temperature: 0,
    },
  });

  let json: unknown = null;
  try { json = JSON.parse(res.text ?? ""); } catch {}
  const check = ExtractionSchema.safeParse(json);
  if (!check.success) {
    console.warn("Model reply didn't match the schema:", res.text);
    return { summary: "", tasks: [] };
  }
  const parsed = check.data;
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