import type {AppData} from "./storage";
import {milestoneCrossings, MALA} from "./calculations";
import {bumpNaam} from "./naams";

/**
 * Add `count` jap (1 for a tap, or many when logging whole malas) and update every counter that depends on it:
 * totals, today's count, bead position, completed malas, streak, per-name totals, milestones and the doha of the day.
 */
export function addJap(d: AppData, count: number, yesterdayKey: string, milestoneNote: (total: number) => string): AppData {
  const n = Math.max(0, Math.floor(count));
  if (n === 0) return d;
  const malaSize = d.malaSize || MALA;
  const crossed = milestoneCrossings(d.totalJap, d.totalJap + n);
  const firstToday = d.lastActive !== d.todayKey;
  const streak = firstToday ? (d.lastActive === yesterdayKey ? d.streak + 1 : 1) : d.streak;
  const beads = d.beadIndex + n;
  const malasDone = Math.floor(beads / malaSize);
  let note = d.note;
  crossed.forEach(total => (note += (note ? "\n" : "") + milestoneNote(total)));
  return {
    ...d,
    totalJap: d.totalJap + n,
    todayJap: d.todayJap + n,
    naamTotals: bumpNaam(d.naamTotals || {}, d.naam, n),
    lastNaam: d.naam,
    beadIndex: beads % malaSize,
    malasToday: d.malasToday + malasDone,
    streak,
    lastActive: d.todayKey,
    note,
    dohaIndex: d.dohaIndex + malasDone,
    milestoneHistory: crossed.length ? [...(d.milestoneHistory || []), ...crossed.map(total => ({total, date: d.todayKey}))] : d.milestoneHistory || [],
    milestoneDates: crossed.length ? [...d.milestoneDates, ...crossed.map(() => d.todayKey)] : d.milestoneDates
  };
}

/** True when this addition takes today's count from below the goal to at or above it. */
export const reachesGoal = (before: number, after: number, goalJap: number) => goalJap > 0 && before < goalJap && after >= goalJap;
