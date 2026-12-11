import { NextResponse } from "next/server";
import { generateText } from "ai";
import { google } from "@ai-sdk/google";
import { SYSTEM_PROMPT, parseAiRequirements } from "@/lib/ai";

// Hosted mode only. Key stays server-side (GOOGLE_GENERATIVE_AI_API_KEY).
export async function POST(req: Request) {
  const { source } = await req.json();
  if (typeof source !== "string" || !source.trim()) return NextResponse.json({ error: "Empty source" }, { status: 400 });
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) return NextResponse.json({ error: "GOOGLE_GENERATIVE_AI_API_KEY is not set" }, { status: 501 });
  try {
    const { text } = await generateText({ model: google("gemini-1.5-flash"), system: SYSTEM_PROMPT, prompt: source });
    return NextResponse.json({ requirements: parseAiRequirements(text) }); // Zod-validated; client re-verifies quotes
  } catch (e) {
    return NextResponse.json({ error: "AI response invalid or failed", detail: String(e) }, { status: 502 });
  }
}
