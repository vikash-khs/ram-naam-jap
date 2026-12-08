/** What the home-screen widget shows. The app saves this whenever the counts change. */
export type WidgetSnapshot = {
  todayKey: string;
  todayJap: number;
  malasToday: number;
  goalJap: number;
  streak: number;
  showStreak: boolean;
  naam: string;
  language: "hi" | "en";
};

export const WIDGET_NAME = "JapCounter";
export const WIDGET_STORAGE_KEY = "ram-naam-widget-v1";

const pad = (n: number) => String(n).padStart(2, "0");
export const localDayKey = (d: Date) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const format = (n: number) => n.toLocaleString("en-IN");

/** Turn a saved snapshot into display text. A snapshot from an earlier day shows zero, like a step counter at midnight. */
export function widgetModel(snapshot: WidgetSnapshot | null, now: Date) {
  const fresh = !!snapshot && snapshot.todayKey === localDayKey(now);
  const en = snapshot?.language === "en";
  const jap = fresh ? snapshot!.todayJap : 0;
  const goal = Math.max(1, snapshot?.goalJap || 1);
  const pct = Math.min(100, Math.round((jap / goal) * 100));
  return {
    title: snapshot ? snapshot.naam : en ? "Ram Naam" : "राम नाम",
    count: format(jap),
    goalText: (en ? "of " : "लक्ष्य ") + format(goal),
    pct,
    malas: (fresh ? snapshot!.malasToday : 0) + (en ? " malas" : " माला"),
    streak: snapshot?.showStreak ? "🔥 " + (snapshot.streak || 0) + (en ? " days" : " दिन") : "",
    hint: snapshot ? (jap === 0 ? (en ? "Tap to start today's jap" : "आज का जप शुरू करें") : pct >= 100 ? (en ? "Goal complete 🙏" : "लक्ष्य पूर्ण 🙏") : "") : en ? "Open the app once to set up" : "सेटअप के लिए ऐप एक बार खोलें"
  };
}
