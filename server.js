import express from "express";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { db } from "./db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_USER = process.env.ADMIN_USER || "admin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 8) {
  console.error("Defina ADMIN_PASSWORD (mínimo 8 caracteres) nas variáveis de ambiente.");
  process.exit(1);
}

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(express.json({ limit: "50kb" }));
app.use((req, res, next) => {
  res.set({ "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin", "X-Frame-Options": "SAMEORIGIN" });
  next();
});

const safeEq = (a, b) => {
  const x = crypto.createHash("sha256").update(String(a)).digest();
  const y = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
};
function auth(req, res, next) {
  const [type, token] = (req.headers.authorization || "").split(" ");
  if (type === "Basic" && token) {
    const [u, ...p] = Buffer.from(token, "base64").toString().split(":");
    if (safeEq(u, ADMIN_USER) && safeEq(p.join(":"), ADMIN_PASSWORD)) return next();
  }
  res.set("WWW-Authenticate", 'Basic realm="Vittra Admin"').status(401).send("Acesso restrito");
}

/* ---------- API pública ---------- */
app.get("/api/content", (req, res) => {
  const settings = Object.fromEntries(db.prepare("SELECT key,value FROM settings").all().map(r => [r.key, r.value]));
  res.json({
    services: db.prepare("SELECT id,category,name,description,duration FROM services WHERE active=1 ORDER BY position,id").all(),
    testimonials: db.prepare("SELECT id,author,text,rating FROM testimonials WHERE active=1 ORDER BY id DESC LIMIT 12").all(),
    settings,
  });
});

const hits = new Map();
app.post("/api/leads", (req, res) => {
  const ip = req.ip, now = Date.now();
  const recent = (hits.get(ip) || []).filter(t => now - t < 10 * 60 * 1000);
  if (recent.length >= 5) return res.status(429).json({ error: "Muitas tentativas. Tente novamente em alguns minutos." });
  const clean = (v, n) => String(v ?? "").trim().slice(0, n);
  const name = clean(req.body.name, 100), phone = clean(req.body.phone, 30);
  if (name.length < 2 || phone.replace(/\D/g, "").length < 10) return res.status(400).json({ error: "Informe nome e telefone com DDD." });
  if (req.body.website) return res.json({ ok: true }); // honeypot anti-spam
  recent.push(now); hits.set(ip, recent);
  db.prepare("INSERT INTO leads (name,phone,interest,message) VALUES (?,?,?,?)")
    .run(name, phone, clean(req.body.interest, 100), clean(req.body.message, 1000));
  res.json({ ok: true });
});

/* ---------- API do painel ---------- */
const TABLES = {
  services: ["category", "name", "description", "duration", "position", "active"],
  testimonials: ["author", "text", "rating", "active"],
  leads: ["handled"],
};
app.use("/api/admin", auth);
app.get("/api/admin/settings", (req, res) =>
  res.json(Object.fromEntries(db.prepare("SELECT key,value FROM settings").all().map(r => [r.key, r.value]))));
app.put("/api/admin/settings", (req, res) => {
  const up = db.prepare("INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value");
  db.transaction(() => { for (const [k, v] of Object.entries(req.body)) up.run(String(k).slice(0, 50), String(v).slice(0, 2000)); })();
  res.json({ ok: true });
});
app.get("/api/admin/:t", (req, res) => {
  const t = req.params.t; if (!TABLES[t]) return res.sendStatus(404);
  res.json(db.prepare(`SELECT * FROM ${t} ORDER BY ${t === "leads" ? "id DESC" : t === "services" ? "position,id" : "id DESC"}`).all());
});
app.post("/api/admin/:t", (req, res) => {
  const t = req.params.t; if (!TABLES[t] || t === "leads") return res.sendStatus(404);
  const cols = TABLES[t].filter(c => req.body[c] !== undefined);
  const r = db.prepare(`INSERT INTO ${t} (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`).run(...cols.map(c => req.body[c]));
  res.json({ id: r.lastInsertRowid });
});
app.put("/api/admin/:t/:id", (req, res) => {
  const t = req.params.t; if (!TABLES[t]) return res.sendStatus(404);
  const cols = TABLES[t].filter(c => req.body[c] !== undefined);
  if (!cols.length) return res.sendStatus(400);
  db.prepare(`UPDATE ${t} SET ${cols.map(c => c + "=?").join(",")} WHERE id=?`).run(...cols.map(c => req.body[c]), req.params.id);
  res.json({ ok: true });
});
app.delete("/api/admin/:t/:id", (req, res) => {
  const t = req.params.t; if (!TABLES[t]) return res.sendStatus(404);
  db.prepare(`DELETE FROM ${t} WHERE id=?`).run(req.params.id);
  res.json({ ok: true });
});

app.get("/admin", auth, (req, res) => res.sendFile(path.join(__dirname, "admin.html")));
app.get("/healthz", (req, res) => res.send("ok"));
app.use(express.static(path.join(__dirname, "public"), { maxAge: "1h" }));
app.listen(PORT, () => console.log(`Vittra no ar na porta ${PORT}`));
