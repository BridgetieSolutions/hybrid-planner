export const pad = (n: number) => String(n).padStart(2, "0");
export const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromKey = (k: string) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
};
export const todayKey = () => toKey(new Date());
export const addDays = (k: string, n: number) => {
  const d = fromKey(k);
  d.setDate(d.getDate() + n);
  return toKey(d);
};
/** 0 = Monday */
export const dow = (k: string) => (fromKey(k).getDay() + 6) % 7;
export const weekOf = (k: string) => addDays(k, -dow(k));
export const weekDays = (weekStart: string) => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
export const fmt = (k: string, o: Intl.DateTimeFormatOptions) => fromKey(k).toLocaleDateString("en-US", o);
export const dayShort = (k: string) => fmt(k, { weekday: "short" });
export const dayLong = (k: string) => fmt(k, { weekday: "long" });
export const monthDay = (k: string) => fmt(k, { month: "short", day: "numeric" });
