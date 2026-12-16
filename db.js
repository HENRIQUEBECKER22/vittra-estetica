import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

const file = process.env.DB_PATH || "./data/vittra.db";
fs.mkdirSync(path.dirname(file), { recursive: true });
export const db = new Database(file);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  duration TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS testimonials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  author TEXT NOT NULL,
  text TEXT NOT NULL,
  rating INTEGER NOT NULL DEFAULT 5,
  active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  interest TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  handled INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);
`);

if (db.prepare("SELECT COUNT(*) c FROM services").get().c === 0) {
  const ins = db.prepare("INSERT INTO services (category,name,description,duration,position) VALUES (?,?,?,?,?)");
  const seed = [
    ["Estética Facial","Limpeza de pele","Remove impurezas, controla a oleosidade e devolve a luminosidade natural da pele.","60 min"],
    ["Estética Facial","Peeling e renovação","Uniformiza o tom e suaviza marcas, com protocolo escolhido conforme o seu tipo de pele.","45 min"],
    ["Estética Facial","Harmonização facial","Resultados naturais, com planejamento e acompanhamento profissional.","60 min"],
    ["Estética Corporal","Drenagem linfática","Ajuda a reduzir o inchaço e a sensação de peso, estimulando a circulação.","60 min"],
    ["Estética Corporal","Modelagem corporal","Técnicas para contorno e firmeza, indicadas após avaliação do seu objetivo.","50 min"],
    ["Estética Corporal","Tratamento para flacidez","Protocolos que estimulam o colágeno e melhoram a textura da pele do corpo.","50 min"],
    ["Bem-estar & Autocuidado","Massagem relaxante","Um intervalo na rotina para aliviar a tensão muscular e desacelerar.","60 min"],
    ["Bem-estar & Autocuidado","Ritual de autocuidado","Combinação de cuidados para pele e corpo, montada de acordo com a sua necessidade.","90 min"],
  ];
  seed.forEach((s, i) => ins.run(...s, i));
  const set = db.prepare("INSERT OR IGNORE INTO settings (key,value) VALUES (?,?)");
  set.run("hours", "Segunda a sexta: 09:00 às 18:00\nSábado: 09:00 às 12:00\nDomingo: fechado");
  set.run("instagram", "https://www.instagram.com/vittra.estetica/");
  set.run("rating", "4,8");
  set.run("rating_count", "35");
}
