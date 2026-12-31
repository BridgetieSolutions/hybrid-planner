import type { TourTab } from "./tour";
import { Icon, Sheet } from "./kit";

export interface Go { tab: TourTab; at?: string; label: string }
export interface Topic { title: string; tips: string[]; go?: Go }

/** **Double stars** mark a real button or heading in the app. guide.test.ts checks that each one still exists. */
export const ROUTINE: Topic[] = [
  { title: "Once, about 10 minutes", go: { tab: "food", at: "foods", label: "Star my foods" }, tips: [
    "Star at least 5 foods you really eat.",
    "Pick a breakfast, then tap **Use every day**.",
    "Tap **Set up default days** and build one for run days and one for lift days.",
    "Add a max for your main lifts, so your first weights make sense.",
  ] },
  { title: "Before each week, 5 minutes", go: { tab: "week", at: "week-row", label: "Open my week" }, tips: [
    "Move workouts around anything on your calendar.",
    "Fill the week's food in one tap with a default day or **Repeat last week**.",
    "On Grocery, check off what you already have and send or copy the rest.",
  ] },
  { title: "Every day, about a minute", go: { tab: "today", at: "session", label: "Open today" }, tips: [
    "Look at the workout and at tomorrow. Tomorrow changes tonight's dinner.",
    "Check off meals and supplements as you have them.",
    "Log the workout while it's fresh.",
  ] },
  { title: "Every two weeks", go: { tab: "plan", at: "body", label: "Check in" }, tips: [
    "Tap **Check in** and update your weight, so protein and portions stay right.",
    "Open **Stats** to see what your logs add up to.",
    "Save a backup in **Settings**.",
  ] },
];

export const TOPICS: Topic[] = [
  { title: "Lifting", go: { tab: "today", at: "session", label: "See today's workout" }, tips: [
    "Tap **Start** and check off each set. The rest timer starts by itself.",
    "Stop with the number of good reps left that it shows. Going to failure every set makes the rest of the week worse.",
    "Not sure about a move? Tap **How to do it** for a moving picture and a tip.",
    "No equipment, or something hurts? Tap **Swap** and pick another lift.",
    "At the end, answer **How was it?** honestly. It adjusts that day's sets next week.",
  ] },
  { title: "Weights and maxes", go: { tab: "plan", at: "maxes", label: "Add a max" }, tips: [
    "You don't need to test a true max. A recent hard set, like 185 for 5, is enough.",
    "Bench, squat and deadlift come first. They also give rough guesses for similar lifts.",
    "After your first session, suggestions come from what you actually lifted. Log the weight, not just the check mark.",
  ] },
  { title: "Running", go: { tab: "today", at: "session", label: "See today" }, tips: [
    "Tap **Log run** and add miles, pace and average heart rate. All three are needed to show your fitness trend.",
    "Keep easy runs in the heart rate range shown. Easy days are what make hard days possible.",
    "Avoid heavy legs the day before a long or hard run. The app warns you when that happens.",
  ] },
  { title: "Food", go: { tab: "today", at: "fuel", label: "See today's fuel" }, tips: [
    "The bars show when carbs matter most that day. Get those meals right first.",
    "Had a good day of eating? Tap **Save this day's food** under your meals, name it, and reuse it any time.",
    "Default days only fill empty spots, so change any single meal without losing the rest.",
    "Want portions? Turn on **Record food amounts** in Settings. Leave it off if you'd rather keep it simple.",
  ] },
  { title: "Groceries", go: { tab: "cart", at: "grocery", label: "Open my list" }, tips: [
    "Pick the week's food first. The list is only as good as the week behind it.",
    "Set **Store order** once to match how you walk your store.",
    "Send the list to an assistant or tap **Copy list**. Items you've checked off are left out.",
    "Amounts are for one person, so buy more if you cook for others.",
  ] },
  { title: "When life gets in the way", go: { tab: "week", at: "week-row", label: "Move a workout" }, tips: [
    "Ran out of time mid-lift? Open it and tap **Finish the rest another day**. Only what's left goes over. The original stays as is.",
    "To do a workout on another day, go to that day and tap **Add session**. Unfinished work is at the top, then all your workouts.",
    "Move it, don't skip it. Tap **Move** on a workout and your meals update to match.",
    "If the week is packed, keep the long run and your main lifts. Drop the small stuff.",
    "Don't cram two missed days into one.",
  ] },
  { title: "Training with a friend", go: { tab: "today", at: "session", label: "Share a workout" }, tips: [
    "Tap the share icon on a workout and send it. It never includes your weights.",
    "They copy the link, then tap **Accept a shared workout**. They can replace that day's workout or keep both.",
    "If you change it after sending, send it again.",
  ] },
  { title: "Your training plan", go: { tab: "plan", at: "plan", label: "See my plan" }, tips: [
    "Plans run in blocks of 3 to 5 weeks, each with one job. Stay with a block before you change it.",
    "Easy weeks are on purpose. That's when the last few weeks turn into progress.",
    "New goal or a race? Tap **Change plan**.",
  ] },
  { title: "Supplements", go: { tab: "today", at: "supps", label: "See supplements" }, tips: [
    "Tap **Edit stack** and turn on only what you take. It then shows what's due each day.",
    "Check with your doctor first if you take medication or have a health condition.",
  ] },
  { title: "Keeping your data safe", go: { tab: "food", at: "foods", label: "Go to Foods" }, tips: [
    "Everything is stored on this phone, not in an account. Deleting the app can erase it.",
    "On Foods, open **Settings** and tap **Export JSON** now and then. That file restores everything.",
    "The app updates itself when you open it. To be sure, tap **Check for an update** in Settings. Your data stays.",
  ] },
];

const Tip = ({ t }: { t: string }) => <>{t.split("**").map((x, i) => (i % 2 ? <b key={i} className="font-semibold text-ink">{x}</b> : x))}</>;
const Tips = ({ t, go }: { t: Topic; go: (g: Go) => void }) => (
  <>
    <ul className="list-disc space-y-1.5 pl-5 text-[16px] text-ink/85 marker:text-dim">{t.tips.map((x) => <li key={x}><Tip t={x} /></li>)}</ul>
    {t.go && <button type="button" className="mt-2 flex min-h-11 items-center gap-1 text-[15px] font-medium text-lift" onClick={() => go(t.go!)}>{t.go.label}<Icon n="right" size={16} /></button>}
  </>
);

export function GuideSheet({ onClose, go, tour }: { onClose: () => void; go: (g: Go) => void; tour: () => void }) {
  return (
    <Sheet title="How this app works" onClose={onClose}>
      <p className="mb-4 text-[17px]">Your training decides your food, and your food builds your grocery list. Change one and the rest follows.</p>
      <h3 className="mb-2 text-[24px]">The routine that works</h3>
      <ol className="space-y-4">
        {ROUTINE.map((r, i) => (
          <li key={r.title} className="flex gap-3"><span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink font-display text-lg font-semibold text-ground">{i + 1}</span>
            <div className="flex-1"><h4 className="mb-1.5 pt-0.5 text-[20px]">{r.title}</h4><Tips t={r} go={go} /></div></li>
        ))}
      </ol>
      <h3 className="mt-6 mb-2 text-[24px]">Get more out of each part</h3>
      <div className="space-y-1.5">
        {TOPICS.map((t) => (
          <details key={t.title} className="group rounded-lg bg-raised px-3.5">
            <summary className="flex min-h-13 cursor-pointer list-none items-center text-[17px] font-medium [&::-webkit-details-marker]:hidden"><span className="flex-1">{t.title}</span><span className="text-dim transition-transform group-open:rotate-90 motion-reduce:transition-none"><Icon n="right" size={18} /></span></summary>
            <div className="pb-2"><Tips t={t} go={go} /></div>
          </details>
        ))}
      </div>
      <button type="button" className="btn mt-5 w-full" onClick={tour}>Walk me through a week</button>
      <p className="mt-3 text-[13px] text-dim">General training and nutrition guidance, not medical advice.</p>
    </Sheet>
  );
}
