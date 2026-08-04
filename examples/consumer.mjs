// Reference consumer for the Unify Storage Service.
// Shows exactly how an external app (e.g. snapshot-kb) uploads / lists / reads an
// object using a project API key. Zero dependencies — only Node 20 globals.
//
// Prereq: in the admin console, create a project, a bucket (public or private), and
// an API key; copy the secret shown once.
//
// Usage:
//   USS_BASE=http://localhost:3046 \
//   USS_API_KEY=uss_xxx \
//   USS_BUCKET=mybucket \
//   node examples/consumer.mjs path/to/file.png

const BASE = process.env.USS_BASE ?? "http://localhost:3046";
const API_KEY = process.env.USS_API_KEY;
const BUCKET = process.env.USS_BUCKET;
const FILE = process.argv[2];

if (!API_KEY || !BUCKET || !FILE) {
  console.error("Usage: USS_API_KEY=... USS_BUCKET=... node examples/consumer.mjs <file>");
  process.exit(1);
}

const { readFile } = await import("node:fs/promises");

async function check(res) {
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.code !== 0) {
    throw new Error(`${res.status} ${res.statusText}: ${json.message ?? "request failed"}`);
  }
  return json.data;
}

// 1. upload
const data = await readFile(FILE);
const form = new FormData();
form.append("file", new Blob([data]), FILE.split("/").pop());
form.append("bucket", BUCKET);

const uploaded = await check(
  await fetch(`${BASE}/api/objects`, {
    method: "POST",
    headers: { "X-API-Key": API_KEY },
    body: form,
  }),
);
console.log("[consumer] uploaded:", uploaded.object.obj_key);
console.log("           deduped:", uploaded.deduped, "| size:", uploaded.object.size_bytes, "| sha:", uploaded.object.sha256?.slice(0, 12));
console.log("           url:", uploaded.url);

// 2. list
const list = await check(await fetch(`${BASE}/api/objects`, { headers: { "X-API-Key": API_KEY } }));
console.log("[consumer] objects in project:", list.length);

// 3. read back via the returned URL (public direct, or short-lived presigned GET)
const readRes = await fetch(uploaded.url);
const body = Buffer.from(await readRes.arrayBuffer());
console.log("[consumer] fetched url:", readRes.status, "| bytes:", body.length, "| match:", body.length === data.length);
