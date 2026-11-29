const { Pool } = require("pg");
const https = require("https");

const NEON_URL =
  process.env.DATABASE_URL ||
  "postgresql://neondb_owner:npg_Lq45QzOJSlCM@ep-fragrant-tree-bdd5m0tb-pooler.c-8.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require";

const BOT_TOKEN = process.env.BOT_TOKEN || "";
const ADMIN_CHAT_ID = process.env.ADMIN_CHAT_ID || "";
const WATER_PRICE = Number(process.env.WATER_PRICE || 18000);

function getPool() {
  if (!globalThis.__waterPool) {
    globalThis.__waterPool = new Pool({
      connectionString: NEON_URL,
      ssl: { rejectUnauthorized: false },
    });
  }
  return globalThis.__waterPool;
}

const pool = getPool();

function sendTelegram(text) {
  return new Promise((resolve) => {
    if (!BOT_TOKEN || !ADMIN_CHAT_ID) return resolve();
    const payload = JSON.stringify({
      chat_id: ADMIN_CHAT_ID,
      text,
      parse_mode: "HTML",
    });
    const req = https.request(
      {
        hostname: "api.telegram.org",
        path: `/bot${BOT_TOKEN}/sendMessage`,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(payload),
        },
      },
      (res) => {
        res.on("data", () => {});
        res.on("end", resolve);
      }
    );
    req.on("error", () => resolve());
    req.write(payload);
    req.end();
  });
}

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      full_name TEXT NOT NULL,
      phone TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'Mijoz',
      created_at TIMESTAMP DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS orders (
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      customer_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      price INTEGER NOT NULL DEFAULT 18000,
      total_amount INTEGER NOT NULL DEFAULT 18000,
      status TEXT NOT NULL DEFAULT 'Yangi',
      created_at TIMESTAMP DEFAULT NOW()
    );
  `);
}

function jsonResponse(statusCode, body) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    },
    body: JSON.stringify(body),
  };
}

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") {
    return jsonResponse(200, { ok: true });
  }

  try {
    await initDb();

    const path = (event.path || "")
      .replace(/^\/\.netlify\/functions\/api/, "")
      .replace(/^\/api/, "");

    const body = event.body ? JSON.parse(event.body) : {};

    if (path === "/register" && event.httpMethod === "POST") {
      const full_name = String(body.full_name || body.name || "").trim();
      const phone = String(body.phone || "").trim();
      const password = String(body.password || "").trim();
      const role = body.role === "Haydovchi" ? "Haydovchi" : "Mijoz";

      if (!full_name || !phone || !password) {
        return jsonResponse(400, {
          ok: false,
          error: "Ism, telefon raqam va parolni kiriting.",
        });
      }

      const existing = await pool.query("SELECT id FROM users WHERE phone = $1", [
        phone,
      ]);
      if (existing.rows.length > 0) {
        return jsonResponse(400, {
          ok: false,
          error: "Bu telefon raqam allaqachon ro'yxatdan o'tgan.",
        });
      }

      const result = await pool.query(
        `INSERT INTO users (full_name, phone, password, role)
         VALUES ($1, $2, $3, $4)
         RETURNING id, full_name, phone, role, created_at`,
        [full_name, phone, password, role]
      );

      await sendTelegram(
        `🆕 <b>Yangi foydalanuvchi</b>\n👤 Ism: ${full_name}\n📞 Tel: ${phone}\n🎭 Rol: ${role}`
      );

      return jsonResponse(200, { ok: true, user: result.rows[0] });
    }

    if (path === "/login" && event.httpMethod === "POST") {
      const phone = String(body.phone || "").trim();
      const password = String(body.password || "").trim();

      if (!phone || !password) {
        return jsonResponse(400, {
          ok: false,
          error: "Telefon raqam va parolni kiriting.",
        });
      }

      const result = await pool.query(
        `SELECT id, full_name, phone, role, created_at
         FROM users
         WHERE phone = $1 AND password = $2`,
        [phone, password]
      );

      if (result.rows.length === 0) {
        return jsonResponse(401, {
          ok: false,
          error: "Telefon raqam yoki parol noto'g'ri.",
        });
      }

      return jsonResponse(200, { ok: true, user: result.rows[0] });
    }

    if (path === "/orders" && event.httpMethod === "GET") {
      const orders = await pool.query(
        `SELECT * FROM orders ORDER BY id DESC`
      );
      return jsonResponse(200, {
        ok: true,
        water_price: WATER_PRICE,
        orders: orders.rows,
      });
    }

    if (path === "/orders" && event.httpMethod === "POST") {
      const customer_name = String(body.customer_name || body.full_name || "Mijoz").trim();
      const phone = String(body.phone || "").trim();
      const quantity = Math.max(1, Number(body.quantity || 1));
      const price = Number(body.price || WATER_PRICE);
      const total_amount = quantity * price;
      const user_id = body.user_id ? Number(body.user_id) : null;

      const inserted = await pool.query(
        `INSERT INTO orders (user_id, customer_name, phone, quantity, price, total_amount, status)
         VALUES ($1, $2, $3, $4, $5, $6, 'Yangi')
         RETURNING *`,
        [user_id, customer_name, phone, quantity, price, total_amount]
      );

      await sendTelegram(
        `💧 <b>Yangi suv buyurtmasi</b>\n👤 Mijoz: ${customer_name}\n📞 Tel: ${phone}\n📦 Soni: ${quantity} ta\n💰 Jami: ${total_amount.toLocaleString()} so'm`
      );

      return jsonResponse(200, { ok: true, order: inserted.rows[0] });
    }

    return jsonResponse(404, { ok: false, error: "Endpoint topilmadi: " + path });
  } catch (err) {
    console.error("API error:", err);
    return jsonResponse(500, {
      ok: false,
      error: err.message || "Server xatosi",
    });
  }
};
