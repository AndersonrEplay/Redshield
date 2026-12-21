require("dotenv").config();
const express = require("express");
const session = require("express-session");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const ADMIN_CODE = process.env.ADMIN_CODE || "";
const SESSION_SECRET = process.env.SESSION_SECRET || "";
const COOKIE_SECURE = process.env.COOKIE_SECURE === "true";
const DATA_FILE = path.join(__dirname, "data", "store.json");

if (ADMIN_CODE.length < 12 || SESSION_SECRET.length < 32) {
  console.error("FEHLER: Bitte ADMIN_CODE (mind. 12 Zeichen) und SESSION_SECRET (mind. 32 Zeichen) in .env setzen.");
  process.exit(1);
}

const defaultStore = {
  products: [
    { id: "script-01", name: "FiveM Script", category: "Scripts", description: "Anpassbares Script für deinen FiveM-Server. Details vor dem Kauf im Support klären.", price: 14.99, active: true },
    { id: "security-01", name: "Server Security Beratung", category: "Security", description: "Manuelle Sicherheitsberatung und Hilfe bei der Absicherung deines Servers.", price: 9.99, active: true },
    { id: "service-01", name: "Server Setup Service", category: "Services", description: "Unterstützung bei Einrichtung und Optimierung deines FiveM-Servers.", price: 24.99, active: true }
  ],
  orders: []
};

function readStore() {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
      fs.writeFileSync(DATA_FILE, JSON.stringify(defaultStore, null, 2));
    }
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    return { products: Array.isArray(parsed.products) ? parsed.products : [], orders: Array.isArray(parsed.orders) ? parsed.orders : [] };
  } catch (e) {
    console.error("Daten konnten nicht gelesen werden:", e.message);
    return structuredClone(defaultStore);
  }
}
let store = readStore();
let writeQueue = Promise.resolve();
function saveStore() {
  const snapshot = JSON.stringify(store, null, 2);
  writeQueue = writeQueue.then(() => fs.promises.writeFile(DATA_FILE + ".tmp", snapshot).then(() => fs.promises.rename(DATA_FILE + ".tmp", DATA_FILE)));
  return writeQueue;
}
function safeEqual(a, b) {
  const aa = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return aa.length === bb.length && crypto.timingSafeEqual(aa, bb);
}
function requireAdmin(req, res, next) {
  if (req.session && req.session.isAdmin === true) return next();
  return res.status(401).json({ error: "Nicht angemeldet." });
}
function cleanText(value, max = 500) {
  return String(value ?? "").trim().slice(0, max);
}

app.disable("x-powered-by");
app.use(helmet({ contentSecurityPolicy: {
  directives: {
    defaultSrc: ["'self'"],
    styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
    fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
    scriptSrc: ["'self'"],
    imgSrc: ["'self'", "data:"],
    connectSrc: ["'self'"]
  }
}}));
app.use(express.json({ limit: "30kb" }));
app.use(session({
  name: "redshield_admin",
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "strict", secure: COOKIE_SECURE, maxAge: 2 * 60 * 60 * 1000 }
}));
app.use(express.static(path.join(__dirname, "public")));
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: true, legacyHeaders: false, message: { error: "Zu viele Versuche. Bitte später erneut versuchen." } });

app.get("/api/config", (req, res) => res.json({ discordUrl: process.env.DISCORD_URL || "" }));
app.get("/api/products", (req, res) => res.json(store.products.filter(p => p.active).map(({ id, name, category, description, price }) => ({ id, name, category, description, price }))));

app.post("/api/orders", async (req, res) => {
  const name = cleanText(req.body.name, 100);
  const email = cleanText(req.body.email, 160);
  const discord = cleanText(req.body.discord, 100);
  const note = cleanText(req.body.note, 1000);
  const items = Array.isArray(req.body.items) ? req.body.items : [];
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || items.length < 1 || items.length > 20) {
    return res.status(400).json({ error: "Bitte Name, gültige E-Mail-Adresse und mindestens ein Produkt angeben." });
  }
  const lines = [];
  for (const item of items) {
    const product = store.products.find(p => p.id === cleanText(item.id, 80) && p.active);
    const qty = Math.max(1, Math.min(10, Number.parseInt(item.quantity, 10) || 1));
    if (!product) return res.status(400).json({ error: "Ein Produkt ist nicht mehr verfügbar. Bitte Warenkorb aktualisieren." });
    lines.push({ productId: product.id, name: product.name, price: product.price, quantity: qty });
  }
  const total = Number(lines.reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(2));
  const order = {
    id: "RS-" + Date.now().toString(36).toUpperCase() + "-" + crypto.randomBytes(2).toString("hex").toUpperCase(),
    createdAt: new Date().toISOString(), status: "Neu",
    customer: { name, email, discord }, note, items: lines, total
  };
  store.orders.unshift(order);
  try { await saveStore(); } catch { store.orders.shift(); return res.status(500).json({ error: "Bestellung konnte nicht gespeichert werden. Bitte Support kontaktieren." }); }
  res.status(201).json({ ok: true, orderId: order.id, message: "Bestellung eingegangen. Das Team meldet sich zur Bestätigung." });
});

app.post("/api/admin/login", loginLimiter, (req, res) => {
  const code = String(req.body.code || "");
  if (!safeEqual(code, ADMIN_CODE)) return res.status(401).json({ error: "Der Admin-Code ist nicht korrekt." });
  req.session.regenerate(err => {
    if (err) return res.status(500).json({ error: "Anmeldung fehlgeschlagen." });
    req.session.isAdmin = true;
    req.session.save(() => res.json({ ok: true }));
  });
});
app.post("/api/admin/logout", requireAdmin, (req, res) => req.session.destroy(() => res.json({ ok: true })));
app.get("/api/admin/me", (req, res) => res.json({ isAdmin: !!(req.session && req.session.isAdmin) }));
app.get("/api/admin/orders", requireAdmin, (req, res) => res.json(store.orders));
app.patch("/api/admin/orders/:id", requireAdmin, async (req, res) => {
  const order = store.orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: "Bestellung nicht gefunden." });
  const allowed = ["Neu", "In Bearbeitung", "Wartet auf Zahlung", "Bezahlt", "Abgeschlossen", "Storniert"];
  if (allowed.includes(req.body.status)) order.status = req.body.status;
  if (typeof req.body.adminNote === "string") order.adminNote = cleanText(req.body.adminNote, 1000);
  await saveStore();
  res.json({ ok: true, order });
});
app.get("/api/admin/products", requireAdmin, (req, res) => res.json(store.products));
app.post("/api/admin/products", requireAdmin, async (req, res) => {
  const name = cleanText(req.body.name, 100), category = cleanText(req.body.category, 40);
  const description = cleanText(req.body.description, 500), price = Number(req.body.price);
  if (!name || !category || !Number.isFinite(price) || price < 0 || price > 10000) return res.status(400).json({ error: "Bitte gültigen Namen, Kategorie und Preis eingeben." });
  const product = { id: "prod-" + crypto.randomBytes(5).toString("hex"), name, category, description, price: Number(price.toFixed(2)), active: true };
  store.products.push(product); await saveStore(); res.status(201).json(product);
});
app.patch("/api/admin/products/:id", requireAdmin, async (req, res) => {
  const p = store.products.find(x => x.id === req.params.id);
  if (!p) return res.status(404).json({ error: "Produkt nicht gefunden." });
  if (req.body.name !== undefined) p.name = cleanText(req.body.name, 100);
  if (req.body.category !== undefined) p.category = cleanText(req.body.category, 40);
  if (req.body.description !== undefined) p.description = cleanText(req.body.description, 500);
  if (req.body.price !== undefined) {
    const price = Number(req.body.price);
    if (!Number.isFinite(price) || price < 0 || price > 10000) return res.status(400).json({ error: "Ungültiger Preis." });
    p.price = Number(price.toFixed(2));
  }
  if (req.body.active !== undefined) p.active = !!req.body.active;
  await saveStore(); res.json(p);
});
app.delete("/api/admin/products/:id", requireAdmin, async (req, res) => {
  const p = store.products.find(x => x.id === req.params.id);
  if (!p) return res.status(404).json({ error: "Produkt nicht gefunden." });
  p.active = false; await saveStore(); res.json({ ok: true });
});

app.get("/admin", (req, res) => res.sendFile(path.join(__dirname, "public", "admin.html")));
app.get("*", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.listen(PORT, () => console.log(`REDSHIELD Shop läuft auf http://localhost:${PORT}`));
