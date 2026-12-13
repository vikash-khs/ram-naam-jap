import * as Notifications from "expo-notifications";
import {scheduleMahimaReminders} from "./notifications";
const mockScheduled = new Map<string, {identifier: string; content: {data: {lang: string}}}>();
jest.mock("react-native", () => ({Platform: {OS: "android"}}));
jest.mock("expo-notifications", () => ({
  SchedulableTriggerInputTypes: {DATE: "date", DAILY: "daily", WEEKLY: "weekly", TIME_INTERVAL: "timeInterval"},
  AndroidImportance: {HIGH: 4, DEFAULT: 3, MAX: 5},
  AndroidAudioUsage: {ALARM: 4},
  AndroidAudioContentType: {SONIFICATION: 4},
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  getAllScheduledNotificationsAsync: jest.fn(async () => [...mockScheduled.values()]),
  cancelScheduledNotificationAsync: jest.fn(async (id: string) => { mockScheduled.delete(id); }),
  scheduleNotificationAsync: jest.fn(async (r: {identifier: string; content: {data: {lang: string}}}) => { mockScheduled.set(r.identifier, {identifier: r.identifier, content: r.content}); return r.identifier; })
}));

describe("naam mahima scheduling", () => {
  beforeEach(() => { mockScheduled.clear(); jest.clearAllMocks(); });
  it("schedules a week ahead once, then only tops up what is missing", async () => {
    await scheduleMahimaReminders("hi", new Date(2026, 11, 13, 13, 0));
    const first = mockScheduled.size;
    expect(first).toBe(5 + 6 * 9); // rest of today (14-22 h) + 6 more days
    (Notifications.scheduleNotificationAsync as jest.Mock).mockClear();
    await scheduleMahimaReminders("hi", new Date(2026, 11, 13, 13, 30));
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    await scheduleMahimaReminders("hi", new Date(2026, 11, 14, 9, 0));
    // yesterday's and this morning's slots are gone from the wanted set; one new day is added
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(9);
  });
  it("rebuilds when the language changes", async () => {
    await scheduleMahimaReminders("hi", new Date(2026, 11, 13, 13, 0));
    (Notifications.scheduleNotificationAsync as jest.Mock).mockClear();
    await scheduleMahimaReminders("en", new Date(2026, 11, 13, 13, 0));
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(59);
    expect([...mockScheduled.values()].every(n => n.content.data.lang === "en")).toBe(true);
  });
});
