import { PGlite } from "@electric-sql/pglite";
import { migrate } from "../lib/local.mjs";
import { writeFile, readFile, mkdir } from "node:fs/promises";
const db = new PGlite();
await migrate(db);
const tables = {};
for (const {
  table_name,
  column_name,
  data_type,
  is_nullable,
  is_generated,
} of (
  await db.query(`
select * from information_schema.columns where table_schema='study6' order by table_name,ordinal_position`)
).rows) {
  (tables[table_name] ??= { columns: {}, constraints: [] }).columns[
    column_name
  ] = {
    type: data_type,
    nullable: is_nullable === "YES",
    generated: is_generated === "ALWAYS",
  };
}
for (const c of (
  await db.query(
    `select c.relname as name,pg_get_constraintdef(p.oid) as def from pg_constraint p join pg_class c on p.conrelid=c.oid where c.relnamespace='study6'::regnamespace order by name,def`,
  )
).rows)
  tables[c.name].constraints.push(c.def);
const body =
  JSON.stringify(
    {
      version: 2,
      schema: "study6",
      tables,
      uniqueActiveCompletion: "completion_events(task_id) WHERE undone IS NULL",
      rules: {
        timezone: "Asia/Seoul",
        calendar: "starts,ends,due,from_day,to_day = inclusive local dates",
        timestamp: "timestamptz, UTC export, KST display",
        period:
          "Filter non-deleted tasks by due inclusive, then use all related logs. Default entire plan.",
        late: "unfinished and due < today in Seoul",
        blocked: "count distinct tasks with a nonblank reason",
        minutes:
          "round elapsed seconds / 60, minimum 1 per positive session; sum task estimates and log minutes; actual minus expected; empty sum 0",
      },
    },
    null,
    2,
  ) + "\n";
const file = "contracts/pds-schema-v2.json";
if (process.argv.includes("--write")) {
  await mkdir("contracts", { recursive: true });
  await writeFile(file, body);
} else if ((await readFile(file, "utf8")) !== body)
  throw Error("DB schema mismatch");
console.log("Schema OK", Object.keys(tables));
await db.close();
