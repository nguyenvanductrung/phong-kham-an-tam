import { expect, test } from "@playwright/test";
import { day, loadVisits, localDay, MAX_REPORT_DAYS, midnight, range, summarize, type Visit } from "../src/app/(workspace)/statistics/model";

const today = "2026-12-20";

test("validates inclusive report ranges before querying appointments", async () => {
  expect(localDay(Date.parse("2026-12-19T17:00:00Z"))).toBe(today);
  expect(range({ period: "week" }, today)).toMatchObject({ from: "2026-12-14", to: today, count: 7 });
  expect(range({ period: "year" }, "2024-12-31")?.count).toBe(MAX_REPORT_DAYS);
  expect(range({ period: "custom", from: "2024-01-01", to: "2024-12-31" }, today)?.count).toBe(MAX_REPORT_DAYS);
  expect(range({ period: "custom", from: "2024-01-01", to: "2025-01-01" }, today)).toBeNull();
  expect(range({ period: "custom", from: "0001-01-01", to: today }, today)).toBeNull();
  expect(range({ period: "custom", from: "2026-02-30", to: today }, today)).toBeNull();
  expect(range({ period: "custom", from: today, to: "2026-12-21" }, today)).toBeNull();
  expect(range({ period: "custom", from: today, to: "2026-12-19" }, today)).toBeNull();

  let calls = 0;
  await expect(loadVisits(midnight("0001-01-01"), midnight(today), async () => {
    calls++;
    return [];
  })).rejects.toThrow("Invalid report range");
  expect(calls).toBe(0);
});

test("splits capped API responses without dropping appointments", async () => {
  const start = midnight("2026-01-01");
  const end = start + 32 * day;
  const visits: Visit[] = Array.from({ length: 600 }, (_, i) => ({
    id: String(i), patientId: String(i), doctorId: "d1", status: "COMPLETED",
    scheduledAt: new Date(start + (i % 30) * day + (i % 20) * 60000).toISOString(),
  }));
  visits.push({ ...visits[0], id: "boundary", scheduledAt: new Date(start + 31 * day).toISOString() });

  const fetched = await loadVisits(start, end, async (a, b) => {
    expect(b - a).toBeLessThanOrEqual(31 * day);
    return visits.filter(v => Date.parse(v.scheduledAt) >= a && Date.parse(v.scheduledAt) < b).slice(0, 500);
  });
  expect(fetched.map(v => v.id).sort()).toEqual(visits.map(v => v.id).sort());
});

test("stops a dense report at a fixed request budget", async () => {
  const start = midnight("2026-01-01");
  const visit: Visit = { id: "appointment", patientId: "p1", doctorId: "d1", status: "COMPLETED", scheduledAt: new Date(start).toISOString() };
  let calls = 0;
  await expect(loadVisits(start, start + MAX_REPORT_DAYS * day, async (a, b) => {
    calls++;
    return b - a > 2 * day ? Array<Visit>(500).fill(visit) : [];
  })).rejects.toThrow("Too many results");
  expect(calls).toBe(96);
});

test("counts unique patients and statuses and filters by doctor", () => {
  const period = range({ period: "custom", from: "2026-11-01", to: "2026-12-20" }, today)!;
  const visits: Visit[] = [
    { id: "1", patientId: "p1", doctorId: "d1", status: "COMPLETED", scheduledAt: "2026-11-01T01:00:00Z", serviceName: "Khám" },
    { id: "2", patientId: "p1", doctorId: "d1", status: "COMPLETED", scheduledAt: "2026-11-02T02:00:00Z", serviceName: "Khám" },
    { id: "3", patientId: "p2", doctorId: "d1", status: "CANCELLED", scheduledAt: "2026-11-02T03:00:00Z" },
    { id: "4", patientId: "p3", doctorId: "d2", status: "NO_SHOW", scheduledAt: "2026-11-03T01:00:00Z" },
    { id: "5", patientId: "p4", doctorId: "d2", status: "BOOKED", scheduledAt: "2026-11-03T02:00:00Z" },
  ];
  const doctors = [{ id: "d1", name: "Doctor 1" }, { id: "d2", name: "Doctor 2" }];
  const all = summarize(visits, period, doctors, "");
  expect(all.total).toBe(5);
  expect(all.people).toBe(1);
  expect(all.buckets).toEqual([2, 1, 1, 1, 0]);
  expect(all.trend[0]).toMatchObject({ scheduled: 5, visits: 2, patients: 1 });
  expect(all.services).toEqual([["Khám", 2]]);
  expect(summarize(visits, period, doctors, "d2").buckets).toEqual([0, 0, 1, 1, 0]);
});
