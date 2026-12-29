/** Hands the grocery list to an assistant app. Links only: nothing is sent until the person taps Send over there. Pure. */
import { bySection, listText, type Aisles, type ShopItem } from "./shopping";

export type AppId = "grokbot" | "grok" | "chatgpt" | "claude" | "perplexity" | "gemini" | "share";
export interface SendTo { app: AppId | null; ask: string; bot?: string }
export const DEFAULT_ASK = "Please put this grocery list in my Whole Foods cart for pickup. Show me the cart before ordering anything.";

/** How each app takes text, checked 2026-12-28. Grok Bot's link is documented by xAI; the web ones work but aren't promised. */
export const APPS: Record<AppId, { name: string; note: string; link?: (text: string, bot?: string) => string; max?: number; pasteOnly?: boolean }> = {
  grokbot: { name: "Grok Bot", note: "Opens a message to your bot with the list filled in", max: 1000, link: (t, bot) => `grokbot://app/v1/prompt?${bot ? `id=${encodeURIComponent(bot)}&` : ""}text=${encodeURIComponent(t)}` },
  grok: { name: "Grok", note: "Opens a new chat with the list filled in", link: (t) => `https://grok.com/?q=${encodeURIComponent(t)}` },
  chatgpt: { name: "ChatGPT", note: "Opens a new chat with the list filled in", link: (t) => `https://chatgpt.com/?q=${encodeURIComponent(t)}` },
  claude: { name: "Claude", note: "Opens a new chat with the list filled in", link: (t) => `https://claude.ai/new?q=${encodeURIComponent(t)}` },
  perplexity: { name: "Perplexity", note: "Opens and asks right away", link: (t) => `https://www.perplexity.ai/search?q=${encodeURIComponent(t)}` },
  gemini: { name: "Gemini", note: "Opens Gemini. Paste the list yourself", pasteOnly: true, link: () => "https://gemini.google.com/app" },
  share: { name: "Another app", note: "Opens your phone's share menu" },
};
export const APP_IDS = Object.keys(APPS) as AppId[];
/** Long links get cut off on phones. */
export const WEB_LINK_MAX = 2000;

export const sendText = (items: ShopItem[], a: Aisles, ask: string) => `${ask.trim()}\n\n${listText(items, a)}`.trim();
/** One line, for apps with a short limit. Still in store order. */
const oneLine = (items: ShopItem[], a: Aisles, ask: string) => `${ask.trim()} ${bySection(items, a).flatMap((g) => g.items).map((i) => `${i.name}: ${i.qty}`).join("; ")}`.trim();

/** The link for an app, or null when the list won't fit and has to be shared or pasted instead. */
export function sendLink(to: SendTo, items: ShopItem[], a: Aisles): string | null {
  const app = to.app && APPS[to.app];
  if (!app?.link) return null;
  if (app.pasteOnly) return app.link("");
  for (const text of [sendText(items, a, to.ask), oneLine(items, a, to.ask)]) {
    // Grok Bot turns line breaks into spaces, so it always gets the one-line version.
    if (app.max && text.includes("\n")) continue;
    if (app.max ? text.length <= app.max : app.link(text).length <= WEB_LINK_MAX) return app.link(text, to.bot);
  }
  return null;
}

/** Pulls a bot's id out of its share link, or takes the id itself. */
export function botId(text: string): string | undefined {
  const t = text.trim();
  if (!t) return undefined;
  let id = t;
  if (/^[a-z]+:\/\//i.test(t)) { try { const u = new URL(t); id = u.searchParams.get("id") ?? u.pathname.split("/").filter(Boolean).at(-1) ?? ""; } catch { return undefined; } }
  return /^[\w-]{4,80}$/.test(id) ? id : undefined;
}
