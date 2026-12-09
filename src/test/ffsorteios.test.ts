import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const html = readFileSync("public/ffsorteios.html", "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
if (!script) throw new Error("Missing giveaway script");

function boot() {
  document.body.innerHTML = html.split("<body>")[1]?.split("<script>")[0] ?? "";
  // Execute the shipped vanilla script without rendering any account passwords.
  return new Function(`${script}; return { sortear, shareInvite, confirmInvite, submitOrder, remainingOrderMs, getState: () => st, contas };`)() as {
    sortear: () => void;
    shareInvite: (index: number) => Promise<void>;
    confirmInvite: (index: number) => void;
    submitOrder: () => boolean;
    remainingOrderMs: () => number;
    getState: () => { id: number; step: number; invites?: { prepared: boolean; confirmed: boolean }[]; order?: { protocol: string; createdAt: number; deadline: number; status: string } } | null;
    contas: { id: number; email: string; nick: string; level: number; ano: number }[];
  };
}

describe("FFSorteios draw rules", () => {
  beforeEach(() => { localStorage.clear(); vi.useFakeTimers(); });
  afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks(); });

  it("contains exactly the 54 supplied accounts", () => {
    const app = boot();
    expect(app.contas.map(c => c.id)).toEqual(Array.from({ length: 54 }, (_, i) => i + 1));
    expect(app.contas.every(c => c.email.endsWith("@gmail.com"))).toBe(true);
    expect(app.contas.find(c => c.id === 3)?.nick).toBe("LENDARIO");
    expect(app.contas.find(c => c.id === 54)).toMatchObject({ nick: "SniperX", level: 55, ano: 2025 });
  });

  it("reserves only one account immediately and retains it after reload", () => {
    const app = boot();
    document.getElementById("humanCheck")?.click();
    vi.advanceTimersByTime(2500);
    app.sortear();
    const first = app.getState()?.id;
    expect(first).toBeTypeOf("number");
    expect(JSON.parse(localStorage.getItem("ffs_estado") ?? "null").id).toBe(first);
    app.sortear();
    expect(app.getState()?.id).toBe(first);
    vi.advanceTimersByTime(3000);
    const revisited = boot();
    revisited.sortear();
    expect(revisited.getState()?.id).toBe(first);
    expect(JSON.parse(localStorage.getItem("ffs_usadas") ?? "[]")).toEqual([first]);
  });

  it("runs random account previews for exactly three seconds", () => {
    const random = vi.spyOn(Math, "random");
    const app = boot();
    document.getElementById("humanCheck")?.click();
    vi.advanceTimersByTime(2500);
    app.sortear();
    vi.advanceTimersByTime(2999);
    expect(document.getElementById("v0")?.classList.contains("show")).toBe(true);
    expect(random.mock.calls.length).toBeGreaterThan(20);
    vi.advanceTimersByTime(1);
    expect(document.getElementById("v1")?.classList.contains("show")).toBe(true);
    expect(document.getElementById("v0")?.classList.contains("show")).toBe(false);
    random.mockRestore();
  });

  it("clears a saved account that has been removed", () => {
    localStorage.setItem("ffs_estado", JSON.stringify({ id: 55, step: 1 }));
    localStorage.setItem("ffs_usadas", JSON.stringify([55, 56]));
    expect(boot().getState()).toBeNull();
    expect(JSON.parse(localStorage.getItem("ffs_usadas") ?? "[]")).toEqual([]);
  });

  it("requires exactly two participant-confirmed invitations before opening the service order", async () => {
    localStorage.setItem("ffs_estado", JSON.stringify({ id: 37, step: 4, chk: [true, true, true] }));
    Object.defineProperty(navigator, "share", { configurable: true, value: vi.fn().mockResolvedValue(undefined) });
    const app = boot();
    const advance = document.getElementById("go4");
    app.confirmInvite(0);
    expect(app.getState()?.invites?.filter(i => i.confirmed)).toHaveLength(0);
    await app.shareInvite(0);
    expect(app.getState()?.invites?.filter(i => i.confirmed)).toHaveLength(0);
    app.confirmInvite(0);
    app.confirmInvite(0);
    advance?.click();
    expect(app.getState()?.step).toBe(4);
    await app.shareInvite(1);
    app.confirmInvite(1);
    expect(app.getState()?.invites?.filter(i => i.confirmed)).toHaveLength(2);
    advance?.click();
    expect(app.getState()?.step).toBe(4);
    vi.advanceTimersByTime(3000);
    advance?.click();
    expect(app.getState()?.step).toBe(6);
  });

  it("does not count a cancelled share as an invitation", async () => {
    localStorage.setItem("ffs_estado", JSON.stringify({ id: 37, step: 4 }));
    Object.defineProperty(navigator, "share", { configurable: true, value: vi.fn().mockRejectedValue(new DOMException("Cancelled", "AbortError")) });
    const app = boot();
    await app.shareInvite(0);
    app.confirmInvite(0);
    expect(app.getState()?.invites?.filter(i => i.confirmed)).toHaveLength(0);
  });

  it("creates the service order without collecting WhatsApp", () => {
    localStorage.setItem("ffs_estado", JSON.stringify({ id: 37, step: 4, invites: [{ prepared: true, confirmed: true }, { prepared: true, confirmed: true }] }));
    const app = boot();
    expect(app.submitOrder()).toBe(true);
    expect(app.getState()?.step).toBe(6);
    expect(app.getState()?.order).not.toHaveProperty("phone");
    expect(app.getState()?.order?.status).toBe("pending_transmission");
  });

  it("migrates the removed contact step to an order with the same account", () => {
    localStorage.setItem("ffs_estado", JSON.stringify({ id: 37, step: 5, invites: [{ prepared: true, confirmed: true }, { prepared: true, confirmed: true }] }));
    const app = boot();
    expect(app.getState()?.id).toBe(37);
    expect(app.getState()?.step).toBe(6);
    expect(app.getState()?.order?.protocol).toMatch(/^FF-\d{8}-[A-F0-9]{8}$/);
    expect(boot().getState()?.order).toEqual(app.getState()?.order);
  });

  it("retains one protocol and an absolute two-hour deadline on every visit and after expiry", () => {
    vi.setSystemTime(new Date("2026-12-09T11:00:00Z"));
    localStorage.setItem("ffs_estado", JSON.stringify({ id: 37, step: 4, invites: [{ prepared: true, confirmed: true }, { prepared: true, confirmed: true }] }));
    const app = boot();
    expect(app.submitOrder()).toBe(true);
    const order = app.getState()?.order;
    expect(order?.deadline).toBe(Date.now() + 7_200_000);
    expect(order?.protocol).toMatch(/^FF-20261209-[A-F0-9]{8}$/);
    expect(app.remainingOrderMs()).toBe(7_200_000);
    vi.advanceTimersByTime(3_600_000);
    const revisited = boot();
    expect(revisited.getState()?.order).toEqual(order);
    expect(revisited.remainingOrderMs()).toBe(3_600_000);
    vi.advanceTimersByTime(3_600_001);
    const expired = boot();
    expect(expired.remainingOrderMs()).toBe(0);
    expect(expired.getState()?.order).toEqual(order);
    expect(expired.getState()?.step).toBe(6);
    expired.sortear();
    expect(expired.getState()?.id).toBe(37);
  });

  it("unlocks the referral steps one at a time with a 30-second return wait", () => {
    localStorage.setItem("ffs_estado", JSON.stringify({ id: 37, step: 3 }));
    const open = vi.spyOn(window, "open").mockReturnValue(window);
    boot();
    const el = (id: string) => document.getElementById(id) as HTMLButtonElement;
    expect(el("rLink").style.display).toBe("none");
    el("pNew").click();
    expect(el("rWarn").style.display).toBe("flex");
    expect(el("rLink").disabled).toBe(true);
    el("rLink").click();
    expect(open).not.toHaveBeenCalled();
    vi.advanceTimersByTime(3000);
    expect(el("rLink").disabled).toBe(false);
    el("rLink").click();
    expect(open).toHaveBeenCalledTimes(1);
    expect(el("rDone").style.display).toBe("none");
    vi.advanceTimersByTime(29_000);
    expect(el("rDone").style.display).toBe("none");
    expect(el("go3").disabled).toBe(true);
    vi.advanceTimersByTime(1_000);
    el("rDone").click();
    expect(el("go3").disabled).toBe(true);
    vi.advanceTimersByTime(3000);
    expect(el("go3").disabled).toBe(false);
  });

  it("holds each step for three seconds so the next one cannot be skipped", () => {
    localStorage.setItem("ffs_estado", JSON.stringify({ id: 37, step: 1, chk: [false, false, false] }));
    const app = boot();
    const el = (id: string) => document.getElementById(id) as HTMLButtonElement;
    el("btn").click();
    expect(el("go1").disabled).toBe(false);
    el("go1").click();
    expect(app.getState()?.step).toBe(2);
    el("readRules").click();
    expect(el("go2").disabled).toBe(true);
    expect(el("go2").textContent).toBe("AGUARDE · 3s");
    el("go2").click();
    expect(app.getState()?.step).toBe(2);

    // recarregar no meio da espera não libera a etapa seguinte
    const revisited = boot();
    el("btn").click();
    expect(el("go2").disabled).toBe(true);
    el("go2").click();
    expect(revisited.getState()?.step).toBe(2);

    vi.advanceTimersByTime(3000);
    expect(el("go2").disabled).toBe(false);
    expect(el("go2").textContent).toBe("ENTENDI, CONTINUAR");
    el("go2").click();
    expect(revisited.getState()?.step).toBe(3);
  });

  it("requires exactly 2.5 seconds for the local confirmation before a new draw", () => {
    const app = boot();
    const participate = document.getElementById("btn") as HTMLButtonElement;
    expect(participate.disabled).toBe(true);
    app.sortear();
    expect(app.getState()).toBeNull();
    document.getElementById("humanCheck")?.click();
    vi.advanceTimersByTime(2499);
    expect(participate.disabled).toBe(true);
    app.sortear();
    expect(app.getState()).toBeNull();
    vi.advanceTimersByTime(1);
    expect(participate.disabled).toBe(false);
    document.getElementById("humanCheck")?.click();
    expect(participate.disabled).toBe(true);
    document.getElementById("humanCheck")?.click();
    vi.advanceTimersByTime(2500);
    participate.click();
    expect(app.getState()?.step).toBe(1);
    vi.advanceTimersByTime(3000);
    boot();
    expect((document.getElementById("btn") as HTMLButtonElement).disabled).toBe(false);
    expect(document.getElementById("humanGate")?.hidden).toBe(true);
  });

  it("opens the intermediary in a separate tab without navigating the giveaway", () => {
    localStorage.setItem("ffs_estado", JSON.stringify({ id: 37, step: 3 }));
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const originalHref = window.location.href;
    boot();
    document.getElementById("pHas")?.click();
    vi.advanceTimersByTime(3000);
    document.getElementById("rLink")?.click();
    expect(open).toHaveBeenCalledWith("/redirecionar.html", "_blank", "noopener,noreferrer");
    expect(window.location.href).toBe(originalHref);
    expect(JSON.parse(localStorage.getItem("ffs_estado") ?? "null").linkAt).toBe(Date.now());
    const again = document.getElementById("again") as HTMLAnchorElement;
    expect(new URL(again.href).pathname).toBe("/redirecionar.html");
    expect(again.target).toBe("_blank");
  });

  it("redirects the intermediary to the exact referral destination", () => {
    const redirectHtml = readFileSync("public/redirecionar.html", "utf8");
    const redirectScript = redirectHtml.match(/<script>([\s\S]*?)<\/script>/)?.[1];
    if (!redirectScript) throw new Error("Missing redirect script");
    const replace = vi.fn();
    new Function("location", redirectScript)({ replace });
    expect(replace).toHaveBeenCalledOnce();
    expect(replace).toHaveBeenCalledWith("https://www.tiktok.com/d/4/ZS95qxf1HCSmw-ikH7L/");
  });

  it("requires reading confirmation before leaving instructions and retains it on reload", () => {
    localStorage.setItem("ffs_estado", JSON.stringify({ id: 37, step: 2 }));
    const app = boot();
    document.getElementById("btn")?.click();
    const next = document.getElementById("go2") as HTMLButtonElement;
    expect(next.disabled).toBe(true);
    next.dispatchEvent(new MouseEvent("click"));
    expect(app.getState()?.step).toBe(2);
    document.getElementById("readRules")?.click();
    expect(next.disabled).toBe(false);
    document.getElementById("readRules")?.click();
    expect(next.disabled).toBe(true);
    document.getElementById("readRules")?.click();
    const revisited = boot();
    document.getElementById("btn")?.click();
    expect((document.getElementById("readRules") as HTMLInputElement).checked).toBe(true);
    document.getElementById("go2")?.click();
    expect(revisited.getState()?.step).toBe(3);
    expect(revisited.getState()?.id).toBe(37);
  });
});
