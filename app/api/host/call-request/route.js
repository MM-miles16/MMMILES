// POST /api/host/call-request — "Request a call" on the host page (/host-registration).
// Sends the owner's name, number, city and car to the team's Telegram (the same bot and chat as
// booking alerts). Plain text, no Markdown, so nothing typed in the form can change the message.
// A few requests per visitor per 10 minutes; nothing is stored.
import { NextResponse } from "next/server";

const CITIES = ["Chennai", "Bengaluru", "Other"];
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 3;
const recent = new Map(); // ip or phone → [timestamps] (per server instance; best effort)

function tooMany(key) {
  const now = Date.now();
  const hits = (recent.get(key) || []).filter((t) => now - t < WINDOW_MS);
  if (hits.length >= MAX_PER_WINDOW) return true;
  hits.push(now);
  recent.set(key, hits);
  return false;
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Please fill in the form again." }, { status: 400 });
  }

  const clean = (v, max) => String(v || "").replace(/\s+/g, " ").trim().slice(0, max);
  const name = clean(body.name, 60);
  const phone = String(body.phone || "").replace(/\D/g, "").slice(-10);
  const city = CITIES.includes(body.city) ? body.city : "Other";
  const car = clean(body.car, 60);

  if (name.length < 2) return NextResponse.json({ error: "Please enter your name." }, { status: 400 });
  if (!/^[6-9]\d{9}$/.test(phone)) return NextResponse.json({ error: "Please enter a valid 10-digit mobile number." }, { status: 400 });

  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  if (tooMany(`ip:${ip}`) || tooMany(`phone:${phone}`)) {
    return NextResponse.json({ error: "We've already got your request. Our team will call you soon." }, { status: 429 });
  }

  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!botToken || !chatId) {
    console.warn("Host call request: Telegram config missing, request not sent");
    return NextResponse.json({ error: "We couldn't send your request right now." }, { status: 503 });
  }

  const text = [
    "📞 Host call request",
    `Name: ${name}`,
    `Phone: +91 ${phone}`,
    `City: ${city}`,
    car ? `Car: ${car}` : null,
    "From: Become a host page",
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text }),
    });
    if (!res.ok) throw new Error(`Telegram ${res.status}`);
  } catch (err) {
    console.error("Host call request failed:", err.message);
    return NextResponse.json({ error: "We couldn't send your request right now." }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
