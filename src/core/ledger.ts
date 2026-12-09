/**
 * Per-device jap ledger.
 *
 * Why: the cloud copy used to be merged by keeping the larger of two snapshots. Two phones chanting on the same day
 * (or offline at the same time) therefore kept only the larger phone's count. The ledger records, for every install
 * ("writer"), how much it chanted on each day and for each name. Only that install ever changes its own entry, and
 * each change bumps the entry's sequence number, so merging picks the newest version of every entry and the totals
 * are the sum of all entries. Undo works because the newest entry simply has a smaller count.
 *
 * Compatibility: snapshots from older app versions (or older data on this phone) carry no consistent ledger. Their
 * totals are treated as floors: the merged result is never lower than them, and any excess is absorbed into `base`.
 * That is exactly the old "keep the larger" behaviour, so mixing versions can never lose more than before, and a
 * snapshot whose stamp matches its own ledger is never used as a floor (so its undo is respected).
 */
export type LedgerEntry = {s: number; d: Record<string, number>; n: Record<string, number>};
export type LedgerBase = {total: number; d: Record<string, number>; n: Record<string, number>};
export type LedgerStamp = {total: number; day: string; today: number};

/** The fields a snapshot needs; AppData satisfies this. */
export type LedgerFields = {
  totalJap: number;
  todayKey: string;
  todayJap: number;
  naamTotals: Record<string, number>;
  ledger?: Record<string, LedgerEntry>;
  ledgerBase?: LedgerBase;
  ledgerStamp?: LedgerStamp | null;
  ledgerWriter?: string;
};

const CAP = 1e9;
const count = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.min(CAP, Math.max(0, Math.floor(v))) : 0);
const isPlain = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/**
 * Keep only finite non-negative whole counts. Zeros are kept on purpose: the cloud write merges maps key by key,
 * so a key that went back to 0 after Undo must be written as 0, not left out.
 */
export function cleanCounts(value: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isPlain(value)) return out;
  for (const [k, v] of Object.entries(value)) {
    if (k.length > 0 && k.length <= 64 && typeof v === "number") out[k] = count(v);
  }
  return out;
}

const signed = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.min(CAP, Math.max(-CAP, Math.trunc(v))) : 0);
/** Entry counts may be negative: an Undo of jap counted before the ledger existed (bounded by the base when derived). */
function cleanSigned(value: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isPlain(value)) return out;
  for (const [k, v] of Object.entries(value)) if (k.length > 0 && k.length <= 64 && typeof v === "number") out[k] = signed(v);
  return out;
}

export function cleanEntries(value: unknown): Record<string, LedgerEntry> {
  const out: Record<string, LedgerEntry> = {};
  if (!isPlain(value)) return out;
  for (const [writer, raw] of Object.entries(value)) {
    if (!isPlain(raw) || !writer || writer.length > 80) continue;
    out[writer] = {s: count(raw.s), d: cleanSigned(raw.d), n: cleanSigned(raw.n)};
  }
  return out;
}

export function cleanBase(value: unknown): LedgerBase {
  if (!isPlain(value)) return {total: 0, d: {}, n: {}};
  return {total: count(value.total), d: cleanCounts(value.d), n: cleanCounts(value.n)};
}

export function cleanStamp(value: unknown): LedgerStamp | null {
  if (!isPlain(value) || typeof value.day !== "string") return null;
  return {total: count(value.total), day: value.day, today: count(value.today)};
}

export const newWriterId = () => "w" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
/** A writer belongs to one install (`installId`) and one lifetime of local data (the random part). */
export const writerFor = (installId: string) => installId + "." + Math.random().toString(36).slice(2, 10);
export const isWriterId = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_.-]{4,80}$/.test(v);

/** True when the snapshot's visible totals were produced from its own ledger by this ledger code. */
export function isConsistent(d: LedgerFields): boolean {
  const s = d.ledgerStamp;
  return !!s && !!d.ledgerBase && s.total === d.totalJap && s.day === d.todayKey && s.today === d.todayJap;
}

export function sumTotal(entries: Record<string, LedgerEntry>): number {
  let t = 0;
  for (const e of Object.values(entries)) for (const v of Object.values(e.d)) t += v;
  return t;
}
export function sumDay(entries: Record<string, LedgerEntry>, day: string): number {
  let t = 0;
  for (const e of Object.values(entries)) t += e.d[day] || 0;
  return t;
}
export function sumNaams(entries: Record<string, LedgerEntry>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const e of Object.values(entries)) for (const [k, v] of Object.entries(e.n)) out[k] = (out[k] || 0) + v;
  return out;
}
/** Every day that has jap in the ledger or in the base, with its derived count. */
export function ledgerDays(base: LedgerBase, entries: Record<string, LedgerEntry>): Record<string, number> {
  const out: Record<string, number> = {...base.d};
  for (const e of Object.values(entries)) for (const [k, v] of Object.entries(e.d)) out[k] = (out[k] || 0) + v;
  return out;
}

const maxCounts = (a: Record<string, number>, b: Record<string, number>) => {
  const out = {...a};
  for (const [k, v] of Object.entries(b)) out[k] = Math.max(out[k] || 0, v);
  return out;
};

/** Newest version of each writer's entry wins (only that writer changes it, so a higher sequence is newer). */
export function mergeEntries(a: Record<string, LedgerEntry>, b: Record<string, LedgerEntry>): Record<string, LedgerEntry> {
  const out = {...a};
  for (const [w, e] of Object.entries(b)) {
    const mine = out[w];
    if (!mine || e.s > mine.s) out[w] = e;
    // Same sequence should mean the same content; if not (a corrupted copy), keep the larger counts so nothing is lost.
    else if (e.s === mine.s) out[w] = {s: e.s, d: maxCounts(mine.d, e.d), n: maxCounts(mine.n, e.n)};
  }
  return out;
}

export const mergeBases = (a: LedgerBase, b: LedgerBase): LedgerBase => ({
  total: Math.max(a.total, b.total),
  d: maxCounts(a.d, b.d),
  n: maxCounts(a.n, b.n)
});

/** Raise the base so the derived totals are at least this snapshot's visible totals (the legacy "keep the larger" rule). */
export function absorbFloors(base: LedgerBase, entries: Record<string, LedgerEntry>, snap: LedgerFields): LedgerBase {
  const total = Math.max(base.total, count(snap.totalJap) - sumTotal(entries));
  const d = {...base.d};
  if (typeof snap.todayKey === "string" && snap.todayKey) {
    const need = count(snap.todayJap) - sumDay(entries, snap.todayKey);
    if (need > (d[snap.todayKey] || 0)) d[snap.todayKey] = need;
  }
  const n = {...base.n};
  const ledgerNaams = sumNaams(entries);
  for (const [k, v] of Object.entries(cleanCounts(snap.naamTotals))) {
    const need = v - (ledgerNaams[k] || 0);
    if (need > (n[k] || 0)) n[k] = need;
  }
  return {total, d, n};
}

/** Recompute the visible totals from base + ledger and stamp them as consistent. */
export type Derived<T> = T & {ledger: Record<string, LedgerEntry>; ledgerBase: LedgerBase; ledgerStamp: LedgerStamp};
export function derive<T extends LedgerFields>(d: T, base: LedgerBase, entries: Record<string, LedgerEntry>): Derived<T> {
  const totalJap = Math.max(0, base.total + sumTotal(entries));
  const todayJap = Math.max(0, (base.d[d.todayKey] || 0) + sumDay(entries, d.todayKey));
  const naamTotals = {...base.n};
  for (const [k, v] of Object.entries(sumNaams(entries))) naamTotals[k] = Math.max(0, (naamTotals[k] || 0) + v);
  return {...d, ledger: entries, ledgerBase: base, totalJap, todayJap, naamTotals, ledgerStamp: {total: totalJap, day: d.todayKey, today: todayJap}};
}

/** Bring a single snapshot onto the ledger (first use after an update, or after a non-ledger change). Never lowers a count. */
export function settle<T extends LedgerFields>(d: T): Derived<T> {
  const entries = cleanEntries(d.ledger);
  const base0 = cleanBase(d.ledgerBase);
  // A single snapshot is always its own floor: even a damaged ledger can never make the visible totals drop.
  return derive(d, absorbFloors(base0, entries, d), entries);
}

/** Record `n` new jap for this install's entry on the snapshot's current day. */
export function ledgerAdd<T extends LedgerFields>(d: T, writer: string, n: number, naam: string): Derived<T> {
  const s = settle(d);
  const entries = {...s.ledger};
  const mine = entries[writer] || {s: 0, d: {}, n: {}};
  entries[writer] = {
    s: mine.s + 1,
    d: {...mine.d, [s.todayKey]: (mine.d[s.todayKey] || 0) + n},
    n: {...mine.n, [naam]: (mine.n[naam] || 0) + n}
  };
  return derive(s, s.ledgerBase, entries);
}

/**
 * Take back up to `n` of today's jap. Only this install's own jap can be taken back: what it chanted today on the
 * ledger, plus what it had counted today before the ledger existed (recorded as a negative amount in its own entry, so
 * the Undo survives merging). Jap chanted today on another phone is never touched. Returns how many were removed.
 */
export function ledgerRemove<T extends LedgerFields>(d: T, writer: string, n: number, naam: string): {data: Derived<T>; removed: number} {
  const s = settle(d);
  const day = s.todayKey;
  const mine = s.ledger[writer] || {s: 0, d: {}, n: {}};
  // Pre-ledger jap of today that no other phone has already taken back.
  let baseLeft = s.ledgerBase.d[day] || 0;
  for (const [w, e] of Object.entries(s.ledger)) if (w !== writer) baseLeft += Math.min(0, e.d[day] || 0);
  const own = (mine.d[day] || 0) + Math.max(0, baseLeft);
  const removed = Math.max(0, Math.min(n, own));
  if (removed === 0) return {data: s, removed: 0};
  const naamFloor = -(s.ledgerBase.n[naam] || 0);
  const entries = {
    ...s.ledger,
    [writer]: {
      s: mine.s + 1,
      d: {...mine.d, [day]: (mine.d[day] || 0) - removed},
      n: {...mine.n, [naam]: Math.max(naamFloor, (mine.n[naam] || 0) - removed)}
    }
  };
  return {data: derive(s, s.ledgerBase, entries), removed};
}

/**
 * Merge the ledgers of two snapshots of the same account. Inconsistent (older-version) snapshots act as floors.
 * `todayKey` is the day the merged copy will show as today.
 */
export function mergeLedgers<T extends LedgerFields>(local: LedgerFields, cloud: LedgerFields, merged: T): Derived<T> {
  const entries = mergeEntries(cleanEntries(local.ledger), cleanEntries(cloud.ledger));
  let base = mergeBases(cleanBase(local.ledgerBase), cleanBase(cloud.ledgerBase));
  for (const side of [local, cloud]) if (!isConsistent(side)) base = absorbFloors(base, entries, side);
  return derive(merged, base, entries);
}
