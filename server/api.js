const express = require("express");
const { pool } = require("./db");

const router = express.Router();

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function text(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function toBiller(row) {
  return {
    slug: row.slug,
    name: row.name,
    email: row.email,
    address: row.address,
    phone: row.phone,
    registration: row.registration,
    vat: row.vat,
    bankName: row.bank_name,
    accountNumber: row.account_number,
    bankBranch: row.bank_branch,
    unit: row.unit,
    itemCategories: JSON.parse(row.item_categories),
    logo: row.logo,
  };
}

async function findBiller(slug) {
  const [rows] = await pool.query("SELECT * FROM billers WHERE slug = ?", [slug]);
  if (!rows.length) throw new HttpError(404, "Business not found.");
  return rows[0];
}

function billerColumns(body) {
  const name = text(body.name, 200);
  if (!name) throw new HttpError(400, "Enter a business name.");
  const logo = typeof body.logo === "string" ? body.logo : "";
  const uploaded = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(logo);
  if (logo && !uploaded && !/^assets\/[\w.-]+$/.test(logo)) {
    throw new HttpError(400, "The logo must be a PNG, JPEG or WebP image.");
  }
  const categories = Array.isArray(body.itemCategories) ? body.itemCategories : [];
  return {
    name,
    email: text(body.email, 200),
    address: text(body.address, 500),
    phone: text(body.phone, 100),
    registration: text(body.registration, 100),
    vat: text(body.vat, 100),
    bank_name: text(body.bankName, 200),
    account_number: text(body.accountNumber, 100),
    bank_branch: text(body.bankBranch, 200),
    unit: text(body.unit, 30),
    item_categories: JSON.stringify(categories.map((item) => text(item, 100)).filter(Boolean).slice(0, 100)),
    logo,
  };
}

// A quotation is stored as the exact form fields and line items, so old ones never change
// when a business or client is edited later.
function cleanContent(body) {
  const { fields, items } = body || {};
  if (!fields || typeof fields !== "object" || !Array.isArray(items) || items.length > 200) {
    throw new HttpError(400, "Invalid quotation.");
  }
  const strings = (object) =>
    Object.fromEntries(
      Object.entries(object || {})
        .filter(([, value]) => typeof value === "string")
        .map(([key, value]) => [key, value.slice(0, 2000)])
    );
  return { fields: strings(fields), items: items.map(strings) };
}

function documentColumns(content) {
  const { fields, items } = content;
  const number = text(fields.number, 100);
  if (!number) throw new HttpError(400, "Enter a document number before saving.");
  const positive = (value) => Math.max(0, Number(value) || 0);
  const subtotal = items.reduce((sum, item) => sum + positive(item.quantity) * positive(item.price), 0);
  const total = subtotal * (1 + Math.min(100, positive(fields.taxRate)) / 100);
  if (!Number.isFinite(total) || total >= 1e15) throw new HttpError(400, "The total is too large.");
  return {
    doc_type: fields.documentTitle === "QUOTATION" ? "QUOTATION" : "TAX INVOICE",
    number,
    doc_date: /^\d{4}-\d{2}-\d{2}$/.test(fields.date || "") ? fields.date : null,
    client_name: text(fields.clientName, 200),
    currency: /^[A-Z]{3}$/.test(fields.currency || "") ? fields.currency : "LKR",
    total: total.toFixed(2),
    data: JSON.stringify(content),
  };
}

async function writeDocument(sql, params) {
  try {
    const [result] = await pool.query(sql, params);
    return result;
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      throw new HttpError(409, "That document number is already saved for this business. Change the number.");
    }
    throw error;
  }
}

// Billers
router.get("/billers", async (req, res) => {
  const [rows] = await pool.query("SELECT * FROM billers ORDER BY id");
  res.json(rows.map(toBiller));
});

router.get("/billers/:slug", async (req, res) => {
  res.json(toBiller(await findBiller(req.params.slug)));
});

router.post("/billers", async (req, res) => {
  const columns = billerColumns(req.body);
  const base = columns.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "business";
  const [existing] = await pool.query("SELECT slug FROM billers WHERE slug = ? OR slug LIKE ?", [base, `${base}-%`]);
  const taken = new Set(existing.map((row) => row.slug));
  let slug = base;
  for (let index = 2; taken.has(slug); index += 1) slug = `${base}-${index}`;
  await pool.query("INSERT INTO billers SET ?", { slug, ...columns });
  res.status(201).json(toBiller(await findBiller(slug)));
});

router.put("/billers/:slug", async (req, res) => {
  const biller = await findBiller(req.params.slug);
  await pool.query("UPDATE billers SET ? WHERE id = ?", [billerColumns(req.body), biller.id]);
  res.json(toBiller(await findBiller(req.params.slug)));
});

// Clients
const clientFields = "id, name, email, address, phone, vat";

router.get("/billers/:slug/clients", async (req, res) => {
  const biller = await findBiller(req.params.slug);
  const [rows] = await pool.query(`SELECT ${clientFields} FROM clients WHERE biller_id = ? ORDER BY name`, [biller.id]);
  res.json(rows);
});

// Saving a client with an existing name updates it.
router.post("/billers/:slug/clients", async (req, res) => {
  const biller = await findBiller(req.params.slug);
  const client = {
    name: text(req.body.name, 200),
    email: text(req.body.email, 200),
    address: text(req.body.address, 500),
    phone: text(req.body.phone, 100),
    vat: text(req.body.vat, 100),
  };
  if (!client.name) throw new HttpError(400, "Enter a client or company name before saving.");
  await pool.query("INSERT INTO clients SET ? ON DUPLICATE KEY UPDATE ?", [{ biller_id: biller.id, ...client }, client]);
  const [rows] = await pool.query(`SELECT ${clientFields} FROM clients WHERE biller_id = ? AND name = ?`, [biller.id, client.name]);
  res.json(rows[0]);
});

router.delete("/billers/:slug/clients/:id", async (req, res) => {
  const biller = await findBiller(req.params.slug);
  await pool.query("DELETE FROM clients WHERE id = ? AND biller_id = ?", [req.params.id, biller.id]);
  res.sendStatus(204);
});

// Draft of the quotation being written, one per business
router.get("/billers/:slug/draft", async (req, res) => {
  const biller = await findBiller(req.params.slug);
  const [rows] = await pool.query("SELECT data FROM drafts WHERE biller_id = ?", [biller.id]);
  res.json(rows.length ? JSON.parse(rows[0].data) : null);
});

router.put("/billers/:slug/draft", async (req, res) => {
  const biller = await findBiller(req.params.slug);
  const data = JSON.stringify(cleanContent(req.body));
  await pool.query("INSERT INTO drafts (biller_id, data) VALUES (?, ?) ON DUPLICATE KEY UPDATE data = ?", [biller.id, data, data]);
  res.sendStatus(204);
});

router.delete("/billers/:slug/draft", async (req, res) => {
  const biller = await findBiller(req.params.slug);
  await pool.query("DELETE FROM drafts WHERE biller_id = ?", [biller.id]);
  res.sendStatus(204);
});

router.get("/billers/:slug/next-number", async (req, res) => {
  const biller = await findBiller(req.params.slug);
  const [rows] = await pool.query("SELECT number FROM documents WHERE biller_id = ? ORDER BY id DESC LIMIT 1", [biller.id]);
  const match = rows[0]?.number.match(/^(.*?)(\d+)$/);
  if (!match) return res.json({ number: null });
  const next = String(BigInt(match[2]) + 1n).padStart(match[2].length, "0");
  return res.json({ number: `${match[1]}${next}` });
});

// Quotation and invoice history
router.get("/documents", async (req, res) => {
  const where = [];
  const params = [];
  if (text(req.query.company, 80)) {
    where.push("b.slug = ?");
    params.push(text(req.query.company, 80));
  }
  if (text(req.query.type, 30)) {
    where.push("d.doc_type = ?");
    params.push(text(req.query.type, 30));
  }
  const search = text(req.query.search, 100);
  if (search) {
    const like = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
    where.push("(d.number LIKE ? OR d.client_name LIKE ?)");
    params.push(like, like);
  }
  const offset = Math.max(0, Math.floor(Number(req.query.offset) || 0));
  const [rows] = await pool.query(
    `SELECT d.id, d.doc_type AS type, d.number, d.doc_date AS date, d.client_name AS clientName,
            d.currency, d.total, d.updated_at AS updatedAt, b.slug AS company, b.name AS companyName
     FROM documents d JOIN billers b ON b.id = d.biller_id
     ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     ORDER BY d.doc_date DESC, d.id DESC LIMIT 100 OFFSET ?`,
    [...params, offset]
  );
  res.json(rows);
});

router.get("/documents/:id", async (req, res) => {
  const [rows] = await pool.query(
    "SELECT d.id, d.data, b.slug AS company FROM documents d JOIN billers b ON b.id = d.biller_id WHERE d.id = ?",
    [req.params.id]
  );
  if (!rows.length) throw new HttpError(404, "Saved document not found.");
  res.json({ id: rows[0].id, company: rows[0].company, ...JSON.parse(rows[0].data) });
});

router.post("/billers/:slug/documents", async (req, res) => {
  const biller = await findBiller(req.params.slug);
  const columns = documentColumns(cleanContent(req.body));
  const result = await writeDocument("INSERT INTO documents SET ?", [{ biller_id: biller.id, ...columns }]);
  res.status(201).json({ id: result.insertId });
});

router.put("/documents/:id", async (req, res) => {
  const columns = documentColumns(cleanContent(req.body));
  const result = await writeDocument("UPDATE documents SET ? WHERE id = ?", [columns, req.params.id]);
  if (!result.affectedRows) throw new HttpError(404, "Saved document not found.");
  res.json({ id: Number(req.params.id) });
});

router.delete("/documents/:id", async (req, res) => {
  await pool.query("DELETE FROM documents WHERE id = ?", [req.params.id]);
  res.sendStatus(204);
});

module.exports = { router };
