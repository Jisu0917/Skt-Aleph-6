export const kst = (ms = Date.now()) =>
  new Date(ms + 9 * 3600000).toISOString().slice(0, 16);
export const day = (date, n = 0) =>
  new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10);
export const stamp = (s) => kst(Date.parse(s)).slice(5).replace("T", " ");
export const duration = (m) =>
  m >= 60
    ? Math.floor(m / 60) + "시간" + (m % 60 ? " " + (m % 60) + "분" : "")
    : m + "분";
export function summarize(db, plan, today, from = "", to = "") {
  const rows = db.tasks
    .filter(
      (t) =>
        !t.deleted &&
        t.plan_id === plan &&
        (!from || t.due >= from) &&
        (!to || t.due <= to),
    )
    .map((t) => {
      const logs = db.logs.filter((l) => l.task_id === t.id);
      const actual = logs.reduce((s, l) => s + l.minutes, 0);
      return {
        ...t,
        logs,
        actual,
        late: !t.done && t.due < today,
        blocked: logs.some((l) => l.reason.trim()),
      };
    });
  const expected = rows.reduce((s, t) => s + t.minutes, 0),
    actual = rows.reduce((s, t) => s + t.actual, 0);
  return {
    rows,
    expected,
    actual,
    delta: actual - expected,
    done: rows.filter((t) => t.done).length,
    late: rows.filter((t) => t.late).length,
    blocked: rows.filter((t) => t.blocked).length,
  };
}
