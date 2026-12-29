import { describe, expect, it } from "vitest";
import { APP_IDS, DEFAULT_ASK, WEB_LINK_MAX, botId, sendLink, sendText, type SendTo } from "./send";
import type { ShopItem } from "./shopping";

const A = { order: [], items: {} };
const item = (n: number, name = `Item & more ${n}`): ShopItem => ({ key: `k${n}`, name, section: "produce", qty: "2 lb", meals: 1, staple: false, foodIds: [] });
const to = (app: SendTo["app"], x: Partial<SendTo> = {}): SendTo => ({ app, ask: DEFAULT_ASK, ...x });
const few = [item(1), item(2)];

describe("sending the list", () => {
  it("opens Grok Bot with a one-line list inside its limit, to the chosen bot", () => {
    const u = sendLink(to("grokbot"), few, A)!;
    expect(u.startsWith("grokbot://app/v1/prompt?text=")).toBe(true);
    const text = decodeURIComponent(u.split("text=")[1]);
    expect(text).toBe(`${DEFAULT_ASK} Item & more 1: 2 lb; Item & more 2: 2 lb`);
    expect(sendLink(to("grokbot", { bot: "bot-123" }), few, A)).toContain("prompt?id=bot-123&text=");
    expect(sendLink(to("grokbot"), Array.from({ length: 80 }, (_, i) => item(i)), A)).toBeNull();
  });
  it("fills in web assistants, shortening before giving up", () => {
    for (const a of ["grok", "chatgpt", "claude", "perplexity"] as const) { const u = new URL(sendLink(to(a), few, A)!); expect(u.protocol).toBe("https:"); expect(u.searchParams.get("q")).toBe(sendText(few, A, DEFAULT_ASK)); }
    for (let n = 1; n < 120; n++) { const u = sendLink(to("claude"), Array.from({ length: n }, (_, i) => item(i)), A); if (u) expect(u.length).toBeLessThanOrEqual(WEB_LINK_MAX); }
    expect(sendLink(to("gemini"), few, A)).toBe("https://gemini.google.com/app");
    expect([sendLink(to("share"), few, A), sendLink(to(null), few, A)]).toEqual([null, null]);
    expect(APP_IDS[0]).toBe("grokbot");
  });
  it("reads a bot id from a link and refuses junk", () => {
    expect(botId("https://grok.com/bot/abc-123_x?s=1")).toBe("abc-123_x"); expect(botId("grokbot://app/v1/prompt?id=b0t9&text=hi")).toBe("b0t9"); expect(botId(" b0t9 ")).toBe("b0t9");
    for (const x of ["", "not a bot!", "https://x.ai/", "a&text=evil"]) expect(botId(x)).toBeUndefined();
  });
});
