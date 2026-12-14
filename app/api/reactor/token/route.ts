import { NextResponse } from "next/server";

const MODEL_NAME = "reactor/lingbot-world-2";
const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  const apiKey = process.env.REACTOR_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Live exploration is not configured yet. You can still browse the map and historical references." },
      { status: 503, headers },
    );
  }
  try {
    const baseUrl = process.env.NEXT_PUBLIC_REACTOR_API_URL || "https://api.reactor.inc";
    const res = await fetch(`${baseUrl}/tokens`, {
      method: "POST",
      signal: AbortSignal.timeout(15_000),
      headers: { "Reactor-API-Key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        expires_after: 3600,
        authorization_details: [{
          type: "session",
          resources: { models: { match: [MODEL_NAME] } },
          constraints: { max_sessions: 3, max_session_duration_seconds: 180 },
        }],
      }),
    });
    if (!res.ok) {
      const error = res.status === 402 ? "Live exploration is temporarily unavailable: the Reactor credit balance needs attention."
        : res.status === 429 ? "All live exploration slots are busy. Please try again shortly."
        : "Reactor could not start live exploration. Please try again later.";
      return NextResponse.json({ error }, { status: res.status === 429 ? 429 : 502, headers });
    }
    const { jwt, expires_at } = await res.json();
    if (typeof jwt !== "string" || !Number.isFinite(expires_at)) throw new Error("Invalid token response");
    return NextResponse.json({ jwt, expires_at }, { headers });
  } catch {
    return NextResponse.json(
      { error: "The live service did not respond. Please retry or return to the map." },
      { status: 502, headers },
    );
  }
}
