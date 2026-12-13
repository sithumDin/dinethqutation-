// Runs against a server already started with `npm start`. Cleans up what it creates.
const test = require("node:test");
const assert = require("node:assert");

const base = `http://127.0.0.1:${process.env.PORT || 3000}`;
let cookie = "";

async function call(path, { method = "GET", body } = {}) {
  const response = await fetch(base + path, {
    method,
    redirect: "manual",
    headers: { cookie, ...(body && { "Content-Type": "application/json" }) },
    body: body && JSON.stringify(body),
  });
  const type = response.headers.get("content-type") || "";
  return { status: response.status, headers: response.headers, data: type.includes("json") ? await response.json() : await response.text() };
}

const signIn = (password) =>
  fetch(`${base}/login`, { method: "POST", redirect: "manual", body: new URLSearchParams({ password }) });

test("server files are never served", async () => {
  for (const path of ["/.env", "/server/db.js", "/package.json", "/%2e%2e/.env"]) {
    assert.notEqual((await call(path)).status, 200, path);
  }
});

test("pages and data need a login", { skip: process.env.DISABLE_LOGIN === "true" }, async () => {
  assert.equal((await call("/api/billers")).status, 401);
  assert.equal((await call("/quotation.html")).status, 302);
  assert.equal((await call("/app.js")).status, 302);
  assert.equal((await signIn("wrong-password")).headers.get("set-cookie"), null);
  cookie = (await signIn(process.env.APP_PASSWORD)).headers.get("set-cookie").split(";")[0];
  assert.equal((await call("/quotation.html")).status, 200);
});

test("billers, clients and drafts", async () => {
  const billers = (await call("/api/billers")).data;
  assert.ok(billers.length >= 3);
  const url = `/api/billers/${billers[0].slug}`;
  assert.equal((await call(url, { method: "PUT", body: billers[0] })).status, 200);

  const client = { name: "Test Client (automated)", address: "A" };
  const first = (await call(`${url}/clients`, { method: "POST", body: client })).data;
  const again = (await call(`${url}/clients`, { method: "POST", body: { ...client, address: "B" } })).data;
  assert.equal(again.id, first.id);
  assert.equal(again.address, "B");
  assert.equal((await call(`${url}/clients/${first.id}`, { method: "DELETE" })).status, 204);

  const before = (await call(`${url}/draft`)).data;
  const draft = { fields: { number: "D1" }, items: [{ price: "5" }] };
  assert.equal((await call(`${url}/draft`, { method: "PUT", body: draft })).status, 204);
  assert.deepEqual((await call(`${url}/draft`)).data, draft);
  if (before) await call(`${url}/draft`, { method: "PUT", body: before });
  else await call(`${url}/draft`, { method: "DELETE" });
});

test("history can be saved, edited, searched and deleted", async () => {
  const url = "/api/billers/hokusei";
  const body = {
    fields: { number: "AUTOTEST_009", documentTitle: "QUOTATION", date: "2026-01-02", clientName: "Acme", taxRate: "18", currency: "LKR" },
    items: [{ quantity: "2", price: "100" }],
  };
  const created = await call(`${url}/documents`, { method: "POST", body });
  assert.equal(created.status, 201);
  const { id } = created.data;
  try {
    assert.equal((await call(`${url}/documents`, { method: "POST", body })).status, 409);
    assert.equal((await call(`${url}/next-number`)).data.number, "AUTOTEST_010");
    body.items[0].quantity = "3";
    assert.equal((await call(`/api/documents/${id}`, { method: "PUT", body })).status, 200);
    const [found] = (await call("/api/documents?search=AUTOTEST_009")).data;
    assert.equal(found.total, "354.00");
    const invoices = (await call("/api/documents?search=AUTOTEST_009&type=TAX%20INVOICE")).data;
    assert.equal(invoices.length, 0);
    assert.equal((await call(`/api/documents/${id}`)).data.items[0].quantity, "3");
  } finally {
    assert.equal((await call(`/api/documents/${id}`, { method: "DELETE" })).status, 204);
  }
  assert.equal((await call(`/api/documents/${id}`)).status, 404);
});
