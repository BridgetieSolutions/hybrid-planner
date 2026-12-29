import { useEffect, useState } from "react";
import type { Move, Part, Pose, Pt } from "../domain/moves";
import { moveFor, tipFor, videoSearch } from "../domain/moves";
import type { Exercise } from "../domain/types";
import { Icon, Sheet } from "./kit";

export const LEN = { sh: 42, th: 44, ua: 30, fa: 28, to: 52 };
const BODY = "#e9e4da", FAR = "#7f8789", HOT = "var(--color-lift)", HOTFAR = "#5c83a8", STEEL = "#59646a", RED = "#c9573a", DARK = "#a8432a";

const mixPt = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** Middle joint of a two-part limb. `s` picks which way it bends. */
function bend(p: Pt, q: Pt, a: number, b: number, s: number): Pt {
  let dx = q[0] - p[0], dy = q[1] - p[1];
  const full = Math.hypot(dx, dy) || 1, d = Math.max(Math.abs(a - b) + 0.5, Math.min(full, a + b - 0.2));
  const u = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - u * u));
  dx /= full; dy /= full;
  return [p[0] + dx * u - dy * h * s, p[1] + dy * u + dx * h * s];
}
export type Joints = Required<Pick<Pose, "hip" | "sh" | "an" | "af" | "kn" | "kf" | "ha" | "hf" | "el" | "ef">> & { toe?: Pt; ball?: Pt; arch: number };
export function joints(m: Move, p: Pose): Joints {
  const r = ((p.lean ?? 0) * Math.PI) / 180;
  const sh: Pt = p.sh ?? [p.hip[0] + LEN.to * Math.sin(r), p.hip[1] - LEN.to * Math.cos(r)];
  if (m.front) {
    const w = 15, h = 8, an = p.an!, af = p.af!, ha = p.ha!, hf = p.hf!;
    const R: Pt = [sh[0] + w, sh[1] + 2], L: Pt = [sh[0] - w, sh[1] + 2], HR: Pt = [p.hip[0] + h, p.hip[1]], HL: Pt = [p.hip[0] - h, p.hip[1]];
    return { hip: p.hip, sh, an, af, ha, hf, kn: p.kn ?? bend(HR, an, LEN.th, LEN.sh, -1), kf: p.kf ?? bend(HL, af, LEN.th, LEN.sh, 1), el: p.el ?? bend(R, ha, LEN.ua, LEN.fa, -1), ef: p.ef ?? bend(L, hf, LEN.ua, LEN.fa, 1), ball: p.ball, arch: 0 };
  }
  const bar = m.gear === "backbar" && !p.ha;
  const an = p.an!, kn = p.kn ?? bend(p.hip, an, LEN.th, LEN.sh, -1);
  const ha: Pt = bar ? [sh[0] - 1, sh[1] - 2] : p.ha ?? [sh[0] + 1, sh[1] + 56];
  const el: Pt = p.el ?? (bar ? [sh[0] - 14, sh[1] + 23] : bend(sh, ha, LEN.ua, LEN.fa, 1));
  const off = (q: Pt): Pt => (m.feet ? [q[0] - 6, q[1] - 3] : [q[0] - 8, q[1] - 1]);
  const af = p.af ?? off(an), hf = p.hf ?? off(ha);
  return { hip: p.hip, sh, an, kn, ha, el, af, kf: p.kf ?? (p.af ? bend(p.hip, af, LEN.th, LEN.sh, -1) : off(kn)), hf, ef: p.ef ?? (p.hf ? bend(sh, hf, LEN.ua, LEN.fa, 1) : off(el)), toe: p.toe, ball: p.ball, arch: p.arch ?? 0 };
}
function blend(a: Joints, b: Joints, t: number): Joints {
  const o = {} as Record<string, unknown>;
  for (const k of Object.keys(a) as (keyof Joints)[]) { const x = a[k], y = b[k] ?? x; o[k] = Array.isArray(x) ? mixPt(x as Pt, y as Pt, t) : typeof x === "number" ? x + ((y as number) - x) * t : x; }
  return o as unknown as Joints;
}

const Seg = ({ a, b, w, c }: { a: Pt; b: Pt; w: number; c: string }) => <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={c} strokeWidth={w} strokeLinecap="round" />;
const Plate = ({ p, r = 17 }: { p: Pt; r?: number }) => <g><circle cx={p[0]} cy={p[1]} r={r} fill={RED} /><circle cx={p[0]} cy={p[1]} r={r - 5} fill="none" stroke={DARK} strokeWidth="1.5" /><circle cx={p[0]} cy={p[1]} r="3" fill={BODY} /></g>;
const Bell = ({ p, v }: { p: Pt; v?: boolean }) => <g transform={`translate(${p[0]} ${p[1]})${v ? " rotate(90)" : ""}`}><rect x="-11" y="-3" width="22" height="6" rx="2" fill={DARK} /><rect x="-13" y="-7" width="7" height="14" rx="2" fill={RED} /><rect x="6" y="-7" width="7" height="14" rx="2" fill={RED} /></g>;

export function Drawing({ m, j }: { m: Move; j: Joints }) {
  const c = (k: Part) => (m.hot.includes(k) ? HOT : BODY);
  const g = m.gear;
  const lying = m.feet === "lying";
  const foot = (a: Pt, k: Pt, col: string, far: boolean, toe?: Pt) => {
    if (toe) return <Seg a={[a[0] - 1, a[1] + 3]} b={toe} w={7} c={col} />;
    if (lying) { const d = Math.atan2(a[1] - k[1], a[0] - k[0]) + (m.rear ? Math.PI / 2 : -Math.PI / 2); return <Seg a={a} b={[a[0] + 11 * Math.cos(d), a[1] + 11 * Math.sin(d)]} w={7} c={col} />; }
    if (m.front) return <Seg a={[a[0], a[1] + 3]} b={[a[0] + (far ? -5 : 5), a[1] + 4]} w={8} c={col} />;
    if (m.feet === "toe") return a[1] > 163 ? <Seg a={a} b={[a[0] - 9, a[1] + 1]} w={7} c={col} /> : <Seg a={a} b={[a[0] + 5, a[1] + 8]} w={7} c={col} />;
    if (m.rear && far && a[1] < 130) return <Seg a={a} b={[a[0] - 9, a[1] + 3]} w={7} c={col} />;
    if (a[1] < 160 && a[1] > 153) return <Seg a={a} b={[a[0] + 10, a[1] + 8]} w={7} c={col} />;
    if (a[1] > 163) return <Seg a={a} b={[a[0] - 9, a[1] + 1]} w={7} c={col} />;
    return <Seg a={[a[0] - 2, a[1] + 4]} b={[a[0] + 13, a[1] + 4]} w={7} c={col} />;
  };
  const ta = Math.atan2(j.sh[1] - j.hip[1], j.sh[0] - j.hip[0]);
  const along = (d: number, h = 0): Pt => [j.sh[0] + d * Math.cos(ta) + h * Math.sin(ta), j.sh[1] + d * Math.sin(ta) - h * Math.cos(ta)];
  const mid: Pt = [(j.hip[0] + j.sh[0]) / 2 - j.arch * 1.6 * Math.sin(ta) * -1, (j.hip[1] + j.sh[1]) / 2 + j.arch * 1.6 * Math.cos(ta)];
  const cable = (from: Pt, to: Pt, k = 0) => <line key={k} x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} stroke="#9aa5a8" strokeWidth="1.8" />;
  const props = m.props?.map((q, i) => <line key={i} x1={q[0]} y1={q[1]} x2={q[2]} y2={q[3]} stroke={STEEL} strokeWidth={q[4]} strokeLinecap={q[4] > 12 ? "butt" : "round"} />);
  const floor = <rect x="-30" y="170" width="264" height="2" fill="var(--color-line)" />;

  if (m.front) {
    const R: Pt = [j.sh[0] + 15, j.sh[1] + 2], L: Pt = [j.sh[0] - 15, j.sh[1] + 2], HR: Pt = [j.hip[0] + 8, j.hip[1]], HL: Pt = [j.hip[0] - 8, j.hip[1]];
    const bentOver = j.hip[1] - j.sh[1] < 34 && j.hip[1] < 100;
    const pair = m.hot.includes("tf") || !m.hot.includes("th");
    const oneArm = g === "db1" || (m.cable && g === "handle" && !m.props?.some((q) => q[0] === 200) && Math.abs(j.ha[0] - j.hf[0]) > 12);
    return (
      <g>{floor}{props}
        <Seg a={HL} b={j.kf} w={14} c={pair ? c("th") : BODY} /><Seg a={j.kf} b={j.af} w={10} c={BODY} />{foot(j.af, j.kf, BODY, true)}
        <Seg a={HR} b={j.kn} w={14} c={c("th")} /><Seg a={j.kn} b={j.an} w={10} c={BODY} />{foot(j.an, j.kn, BODY, false)}
        {m.cable && (g === "footplate" ? cable(m.cable, j.an) : g === "band2" ? <>{cable([m.cable[0], m.cable[1]], j.ha)}{cable([200 - m.cable[0], m.cable[1]], j.hf, 1)}</> : <>{cable(m.cable, j.ha)}{m.props?.some((q) => q[0] === 200) && cable([200 - m.cable[0], m.cable[1]], j.hf, 1)}</>)}
        <path d={`M${L[0]} ${L[1]}L${R[0]} ${R[1]}L${HR[0]} ${HR[1]}L${HL[0]} ${HL[1]}Z`} fill={c("to")} stroke={c("to")} strokeWidth="12" strokeLinejoin="round" />
        {!bentOver && <Seg a={j.sh} b={[j.sh[0], j.sh[1] - 9]} w={8} c={BODY} />}
        <circle cx={j.sh[0] + (j.sh[0] - j.hip[0]) * 0.3} cy={j.sh[1] - (bentOver ? 2 : 20)} r="11" fill={BODY} stroke={bentOver ? "var(--color-panel)" : "none"} strokeWidth="2" />
        {g === "barF" && <><Seg a={[j.hf[0] - 52, j.hf[1]]} b={[j.ha[0] + 52, j.ha[1]]} w={4} c="#9aa5a8" />{[j.hf[0] - 48, j.ha[0] + 48].map((x) => <rect key={x > 100 ? 1 : 0} x={x - 4} y={j.ha[1] - 21} width="8" height="42" rx="3" fill={RED} />)}</>}
        {g === "band2" && !m.cable && <Seg a={j.ha} b={j.hf} w={2.5} c={RED} />}
        {[[L, j.ef, j.hf, 0], [R, j.el, j.ha, 1]].map(([s, e, h, near]) => <g key={near as number}><Seg a={s as Pt} b={e as Pt} w={12} c="var(--color-panel)" /><Seg a={s as Pt} b={e as Pt} w={9} c={oneArm && !near ? BODY : c("ua")} /><Seg a={e as Pt} b={h as Pt} w={8} c={BODY} /></g>)}
        {(g === "db" || g === "db1") && <><Bell p={j.ha} />{g === "db" && <Bell p={j.hf} />}</>}
        {g === "dbv" && <Bell p={[(j.ha[0] + j.hf[0]) / 2, j.ha[1]]} v />}
        {g === "ball" && <Plate p={[(j.ha[0] + j.hf[0]) / 2, j.ha[1]]} r={9} />}
      </g>
    );
  }
  const barAt: Pt = [j.sh[0] - 5, j.sh[1] - 4];
  const head = along(20);
  return (
    <g>{floor}{props}
      {g === "backpad" && <Seg a={along(6, -15)} b={along(-54, -15)} w={7} c={STEEL} />}
      <Seg a={j.sh} b={j.ef} w={8} c={FAR} /><Seg a={j.ef} b={j.hf} w={7} c={FAR} />
      {g === "db" && <Bell p={j.hf} />}
      <Seg a={j.hip} b={j.kf} w={13} c={m.hot.includes("tf") ? HOTFAR : FAR} /><Seg a={j.kf} b={j.af} w={9} c={FAR} />{foot(j.af, j.kf, FAR, true, j.toe && Math.abs(j.af[1] - j.an[1]) < 6 ? [j.toe[0] - 8, j.toe[1] - 1] : undefined)}
      <path d={`M${j.hip[0]} ${j.hip[1]}Q${mid[0]} ${mid[1]} ${j.sh[0]} ${j.sh[1]}`} stroke={c("to")} strokeWidth="19" strokeLinecap="round" fill="none" />
      <Seg a={j.sh} b={along(10)} w={8} c={BODY} /><circle cx={head[0]} cy={head[1]} r="11" fill={BODY} />
      {g === "backplate" && <Seg a={along(-12, 14)} b={along(-34, 14)} w={7} c={RED} />}
      <Seg a={j.hip} b={j.kn} w={14} c={c("th")} /><Seg a={j.kn} b={j.an} w={10} c={c("sh")} />{foot(j.an, j.kn, BODY, false, j.toe)}
      {m.cable && cable(m.cable, j.ha)}
      {m.pole && <Seg a={m.pole} b={j.ha} w={5} c="#9aa5a8" />}
      {g === "backbar" && <Plate p={barAt} />}{g === "plate" && <Plate p={j.ha} />}{g === "plate21" && <Plate p={[j.ha[0], j.ha[1] + 1]} r={21} />}
      {g === "hipbar" && <Plate p={[j.hip[0] + 1, j.hip[1] - 15]} />}{g === "hipdb" && <Bell p={[j.hip[0], j.hip[1] - 14]} />}
      {g === "belt" && <>{cable([j.hip[0] + 6, j.hip[1]], [j.hip[0] + 10, j.hip[1] + 30])}<Plate p={[j.hip[0] + 10, j.hip[1] + 34]} r={11} /></>}
      {g === "bag" && <rect x={j.sh[0] + 8} y={j.sh[1] - 2} width="26" height="44" rx="11" fill={RED} />}
      {g === "wheel" && <Plate p={j.ha} r={15} />}
      {g === "rope" && <ellipse cx={j.ha[0] - 16} cy={(j.ha[1] - 34) / 2 + 66} rx="58" ry={104 - (j.ha[1] - 34) / 2} fill="none" stroke={RED} strokeWidth="2.5" />}
      <Seg a={j.sh} b={j.el} w={12} c="var(--color-panel)" /><Seg a={j.sh} b={j.el} w={9} c={c("ua")} /><Seg a={j.el} b={j.ha} w={8} c={c("fa")} />
      {(g === "db" || g === "db1") && <Bell p={j.ha} />}{g === "dbv" && <Bell p={j.ha} v />}{g === "elbar" && <Plate p={[j.el[0] + 5, j.el[1] - 3]} />}
      {g === "kb" && <g><circle cx={j.ha[0]} cy={j.ha[1] + 13} r="10" fill={RED} /><circle cx={j.ha[0]} cy={j.ha[1] + 1} r="5" fill="none" stroke={DARK} strokeWidth="3" /></g>}
      {g === "ball" && j.ball && <circle cx={j.ball[0]} cy={j.ball[1]} r="11" fill={RED} />}
      {g === "handle" && <Seg a={[j.ha[0], j.ha[1] - 6]} b={[j.ha[0], j.ha[1] + 6]} w={4} c={RED} />}
      {(g === "dot" || (g === "belt" && m.tall)) && <circle cx={j.ha[0]} cy={j.ha[1] - 1} r="5" fill={RED} />}
      {g === "footdb" && <Bell p={[j.an[0] - 4, j.an[1] - 8]} />}
      {g === "footplate" && !m.props && <Seg a={[j.an[0] - 8, 167]} b={[j.an[0] + 10, 167]} w={5} c={RED} />}
      {g === "footplate" && m.props && <Seg a={[j.an[0] - 12, j.an[1] - 20]} b={[j.an[0] + 20, j.an[1] + 14]} w={7} c={RED} />}
    </g>
  );
}

export const viewBox = (m: Move) => (m.tall ? "-28 -60 260 236" : "-10 -10 218 186");
const ease = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;
/** Where the loop is at `ms`: which two poses and how far between. Pauses briefly at each end. */
export function frameAt(m: Move, ms: number): [number, number, number] {
  const n = m.p.length, step = m.fast ? 520 : 1150, rest = m.fast ? 180 : 420;
  const path = m.once ? m.p.map((_, i) => i) : [...m.p.map((_, i) => i), ...m.p.map((_, i) => i).slice(1, -1).reverse()];
  const legs = m.once ? n - 1 : path.length;
  const endHold = m.once ? 900 : 0;
  const t = ms % (legs * (step + rest) + endHold);
  const k = Math.min(legs - 1, Math.floor(t / (step + rest)));
  const f = Math.min(1, Math.max(0, (t - k * (step + rest) - rest) / step));
  return [path[k], path[(k + 1) % path.length], ease(f)];
}

export function Figure({ m, label }: { m: Move; label: string }) {
  const still = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [ms, setMs] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (still || paused) return;
    let id = 0, last = performance.now();
    const tick = (now: number) => { const d = Math.min(100, now - last); last = now; setMs((x) => x + d); id = requestAnimationFrame(tick); };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [still, paused]);
  const js = m.p.map((p) => joints(m, p));
  if (still) return <div className="grid grid-cols-2 gap-2">{[js[0], js[js.length === 2 ? 1 : js.length - 1]].map((j, i) => <figure key={i} className="m-0"><svg viewBox={viewBox(m)} className="block w-full rounded-lg" role="img" aria-label={`${label}, ${i ? "finish" : "start"}`}><Drawing m={m} j={j} /></svg><figcaption className="text-center text-[14px] text-dim">{i ? "Finish" : "Start"}</figcaption></figure>)}</div>;
  const [a, b, t] = frameAt(m, ms);
  return (
    <button type="button" className="block w-full" aria-label={paused ? "Play" : "Pause"} onClick={() => setPaused(!paused)}>
      <svg viewBox={viewBox(m)} className="mx-auto block max-h-[46dvh] w-full" role="img" aria-label={`${label} demonstration`}><Drawing m={m} j={blend(js[a], js[b], t)} /></svg>
    </button>
  );
}

export function DemoSheet({ ex, onClose }: { ex: Exercise; onClose: () => void }) {
  const m = moveFor(ex.id), tip = tipFor(ex.id);
  return (
    <Sheet title={ex.name} onClose={onClose}>
      {m && <Figure m={m} label={ex.name} />}
      {tip && <p className="mt-3 text-[18px] leading-snug">{tip}.</p>}
      {m ? <p className="mt-2 text-[14px] text-dim"><span className="mr-1.5 inline-block size-2.5 rounded-full bg-lift" />Blue is where the work is. Tap the picture to pause.</p>
        : <p className="mt-2 text-[15px] text-dim">There's no drawing for this one yet. The video search shows it.</p>}
      <a className="btn mt-4 w-full" href={videoSearch(ex.name)} target="_blank" rel="noopener noreferrer"><Icon n="play" size={18} />Find a video</a>
      <p className="mt-2 text-[13px] text-dim">Opens a YouTube search. The drawing shows the basic movement, so ask a coach if anything hurts or feels wrong.</p>
    </Sheet>
  );
}
