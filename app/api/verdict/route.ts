import { NextResponse } from "next/server";
import { StrKey } from "@stellar/stellar-sdk";
import { getCallsOf, getStats } from "@/lib/stellar";
import { ruleVerdict, verdictPrompt } from "@/lib/verdict";

export const dynamic = "force-dynamic";

const cache = new Map<string, { at: number; body: { verdict: string; source: "ai" | "rules" } }>();
const TTL_MS = 5 * 60_000;

export async function POST(req: Request) {
  let address = "";
  try {
    address = String((await req.json())?.address ?? "");
  } catch {
    /* fallthrough */
  }
  if (!StrKey.isValidEd25519PublicKey(address) && !StrKey.isValidContract(address)) {
    return NextResponse.json({ error: "Invalid Stellar address" }, { status: 400 });
  }

  // Always read the record from chain on the server. Never trust numbers from the client.
  const [stats, calls] = await Promise.all([getStats(address), getCallsOf(address, 50)]);
  const key = `${address}:${stats.calls}:${stats.wins}:${stats.losses}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return NextResponse.json(hit.body);

  const fallback = { verdict: ruleVerdict(stats, calls), source: "rules" as const };
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey || stats.wins + stats.losses === 0) {
    cache.set(key, { at: Date.now(), body: fallback });
    return NextResponse.json(fallback);
  }

  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL ?? "openai/gpt-oss-120b",
        messages: [{ role: "user", content: verdictPrompt(address, stats, calls) }],
        temperature: 0.4,
        max_completion_tokens: 600,
        reasoning_effort: "low",
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`Groq ${res.status}`);
    const data = await res.json();
    const text = String(data?.choices?.[0]?.message?.content ?? "").trim();
    if (!text) throw new Error("empty");
    const body = { verdict: text, source: "ai" as const };
    cache.set(key, { at: Date.now(), body });
    return NextResponse.json(body);
  } catch {
    return NextResponse.json(fallback);
  }
}
