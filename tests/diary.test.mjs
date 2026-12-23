import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { migrate, rpc } from "../lib/local.mjs";
import { summarize, kst } from "../lib/study.mjs";
import { randomUUID } from "node:crypto";

test("study6 SQL, independent PostgreSQL", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec("create role anon; create role authenticated;");
  await migrate(db);
  await migrate(db);
  await db.exec("set role anon");
  await assert.rejects(db.query("select * from study6.plans"));
  const act = (op, data = {}) => rpc(db, op, data);
  const state = await act("read");
  const p = state.plans[0],
    task = state.tasks[0];
  await t.test("initial data and separate plan versions", async () => {
    assert.equal(state.tasks.length, 7);
    assert.equal(state.logs.length, 0);
    assert.equal(state.plans.length, 1);
    assert.equal(summarize(state, p.id, p.starts).expected, 300);
    await act("plan", { ...p, title: "v2" });
    const d = await act("plan", { ...p, title: "v3" });
    assert.deepEqual(
      d.versions.map((v) => v.original.title),
      ["v2", p.title],
    );
  });
  await t.test(
    "concurrent completion, undo, stale retry, fresh completion",
    async () => {
      const id = task.id,
        request_id = randomUUID();
      await Promise.all([
        act("complete", { id, request_id }),
        act("complete", { id, request_id: randomUUID() }),
      ]);
      let d = await act("read");
      assert.equal(d.events.length, 1);
      assert.equal(summarize(d, p.id, p.starts).done, 1);
      await act("undo", { id });
      d = await act("complete", { id, request_id: d.events[0].id });
      assert.equal(summarize(d, p.id, p.starts).done, 0);
      d = await act("complete", { id, request_id: randomUUID() });
      assert.equal(d.events.filter((e) => !e.undone).length, 1);
    },
  );
  await t.test(
    "log totals, blocked tasks, time limits, KST midnight",
    async () => {
      const log = {
        id: task.id,
        started: "2025-03-02T23:50:00+09:00",
        ended: "2025-03-03T00:10:00+09:00",
        reason: "용어",
        request_id: randomUUID(),
      };
      await act("log", log);
      await act("log", log);
      const d = await act("log", {
        ...log,
        request_id: randomUUID(),
        started: "2025-03-03T00:10:00+09:00",
        ended: "2025-03-03T00:35:00+09:00",
      });
      assert.equal(d.logs.length, 2);
      assert.equal(d.plans[0].minutes, 300);
      const a = summarize(d, p.id, p.ends, p.starts, p.starts);
      assert.equal(a.blocked, 1);
      assert.equal(a.actual, 45);
      assert.equal(a.delta, 5);
      assert.equal(a.late, 0);
      assert.equal(kst(Date.parse("2025-03-02T15:00:00Z")), "2025-03-03T00:00");
      await assert.rejects(
        act("log", { ...log, ended: log.started, request_id: randomUUID() }),
      );
    },
  );
  await t.test(
    "create, edit, soft delete, improvement and next plan",
    async () => {
      const { id, ...fields } = task;
      const added = await act("task", {
        ...fields,
        title: "<script>text</script>",
      });
      const tmp = added.tasks.find((t) => t.title.startsWith("<script>"));
      assert.ok(tmp);
      const edited = await act("task", { ...tmp, title: "ok" });
      assert.equal(edited.tasks.find((t) => t.id === tmp.id).title, "ok");
      const deleted = await act("delete", { id: tmp.id });
      assert.equal(summarize(deleted, p.id, p.starts).rows.length, 7);
      const d = await act("next", {
        ...p,
        id: undefined,
        plan_id: p.id,
        improvement: "오답 복습",
        title: "다음 주",
      });
      assert.equal(d.reviews[0].next_id, d.made);
      assert.equal(d.reviews[0].plan_id, p.id);
      assert.equal(d.plans.length, 2);
      assert.equal(summarize(d, d.made, p.starts).delta, 0);
    },
  );
});
test("six-task acceptance fixture", () => {
  const tasks = [30, 20, 10, 15, 10, 90].map((minutes, id) => ({
    id,
    minutes,
    plan_id: "p",
    due: ["01", "01", "02", "03", "02", "01"][id],
    done: [0, 4].includes(id),
    deleted: id === 5,
  }));
  const logs = [
    [0, 20],
    [0, 25],
    [1, 15],
    [4, 30],
    [5, 60],
  ].map(([task_id, minutes]) => ({
    task_id,
    minutes,
    reason: task_id === 0 ? "개념" : "",
  }));
  const d = summarize({ tasks, logs }, "p", "02");
  assert.deepEqual(
    [d.rows.length, d.done, d.late, d.blocked, d.expected, d.actual, d.delta],
    [5, 2, 1, 1, 85, 90, 5],
  );
  assert.equal(summarize({ tasks, logs }, "p", "02", "02", "02").delta, 10);
});
