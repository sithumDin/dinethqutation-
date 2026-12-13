const fs = require("node:fs");
const path = require("node:path");
const mysql = require("mysql2/promise");

const pool = mysql.createPool({
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  charset: "utf8mb4",
  dateStrings: true,
  connectionLimit: 10,
});

// Creates any missing tables and, on an empty database only, loads the starter data.
async function migrate() {
  const schema = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
  for (const statement of schema.split(";").map((part) => part.trim()).filter(Boolean)) {
    await pool.query(statement);
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[{ count }]] = await connection.query("SELECT COUNT(*) AS count FROM billers");
    if (count === 0) await seed(connection);
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function seed(connection) {
  const { billers, clients } = require("./seed-data.json");
  for (const biller of billers) {
    const [result] = await connection.query("INSERT INTO billers SET ?", {
      slug: biller.slug,
      name: biller.name,
      email: biller.email,
      address: biller.address,
      phone: biller.phone,
      registration: biller.registration,
      vat: biller.vat,
      bank_name: biller.bankName,
      account_number: biller.accountNumber,
      bank_branch: biller.bankBranch,
      unit: biller.unit,
      item_categories: JSON.stringify(biller.itemCategories),
      logo: biller.logo,
    });
    for (const client of clients) {
      await connection.query("INSERT INTO clients SET ?", {
        biller_id: result.insertId,
        name: client.name,
        address: client.address,
        phone: client.phone,
        vat: client.vat || "",
      });
    }
  }
}

module.exports = { pool, migrate };
