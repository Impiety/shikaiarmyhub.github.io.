import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, onAuthStateChanged, signOut }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getDatabase, ref, get, child } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import { SITE, FIREBASE } from "./config.js";

/* Configuration Firebase : publique par nature, la sécurité repose sur les règles
   Firestore / Realtime Database. Aucune clé secrète ne doit jamais figurer ici. */

/* Adresse du site « Effectifs » (site séparé). Tant qu'elle est vide, le lien est grisé. */
export const EFFECTIF_URL = "";

const app = initializeApp(FIREBASE);
export const db = getFirestore(app);
export const auth = getAuth(app);
const rtdb = getDatabase(app);

/* ── Sécurité des contenus ── */
const MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "`": "&#96;" };
export const esc = s => String(s ?? "").replace(/[&<>"'`]/g, c => MAP[c]);
export const safeColor = (c, f = "#6FD0B8") => /^#[0-9a-f]{6}$/i.test(c || "") ? c : f;
export function safeUrl(u) {
  u = String(u ?? "").trim();
  if (!u || /[\u0000-\u001f]/.test(u)) return "";
  try { const p = new URL(u, location.href); return ["http:", "https:"].includes(p.protocol) ? p.href : ""; }
  catch { return ""; }
}

/* ── Rôle de l'utilisateur connecté (lu dans Realtime Database : admins/<email>) ── */
let role = null;
const subs = new Set();
export const getRole = () => role;
export const onRole = f => { subs.add(f); f(role); };

onAuthStateChanged(auth, async u => {
  role = null;
  if (u && u.emailVerified && u.email) {
    try {
      const key = u.email.trim().toLowerCase().replace(/\./g, ",");
      const s = await get(child(ref(rtdb), SITE.prefix + "admins/" + key));
      const r = s.exists() ? s.val()?.role : null;
      if (["admin", "superadmin"].includes(r)) role = r;
    } catch (e) { console.warn("Lecture du rôle impossible :", e.code || e.message); }
  }
  paintAuth(u);
  subs.forEach(f => f(role));
});

/* ── Animations : désactivables, mémorisées ── */
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
const animOn = () => store.get("konoha_anim") !== "off" && !reduced;
document.documentElement.dataset.anim = animOn() ? "on" : "off";

/* ── Menu (une seule source pour toutes les pages) ── */
const NAV = [
  { t: "Accueil", h: "index.html" },
  { t: "Informations", sub: [
    { t: "Effectifs", h: EFFECTIF_URL, ext: true },
    { t: "Règlement", h: "discipline.html" },
    { t: "Prérequis" },
    { t: "Promotions", h: "promotions.html" }
  ] },
  { t: "Formations", h: "formations.html" },
  { t: "Escouades", h: "escouades.html" },
  { t: "Médailles" },
  { t: "Rapports" },
  ...(SITE.hubUrl ? [{ t: "← Hub Konoha", h: SITE.hubUrl, ext: true }] : [])
];
const here = location.pathname.split("/").pop() || "index.html";
const link = i => i.h
  ? `<a href="${esc(i.h)}"${i.ext ? ' target="_blank" rel="noopener noreferrer"' : ""}${i.h === here ? ' class="on" aria-current="page"' : ""}>${esc(i.t)}</a>`
  : `<a class="soon" aria-disabled="true" tabindex="-1">${esc(i.t)}<small>bientôt</small></a>`;
const item = i => i.sub
  ? `<div class="dd"><button type="button" aria-haspopup="true">${esc(i.t)} ▾</button><div class="sub">${i.sub.map(link).join("")}</div></div>`
  : link(i);

function mount() {
  document.body.insertAdjacentHTML("afterbegin", `
    <header class="hd">
      <a class="brand" href="index.html"><span class="lf" aria-hidden="true"></span><span>${esc(SITE.brand)}</span></a>
      <button class="burger" type="button" aria-label="Ouvrir le menu" aria-expanded="false">☰</button>
      <nav class="mn" aria-label="Navigation principale">${NAV.map(item).join("")}
        <div class="au"><span id="who"></span><button class="btn g" id="login" type="button">Connexion</button><button class="btn g" id="logout" type="button" hidden>Déconnexion</button></div>
      </nav>
    </header>`);
  document.body.insertAdjacentHTML("beforeend", `
    <footer class="ft"><span>${esc(SITE.name)} · Serveur Naruto RP</span>
      <button id="animBtn" type="button"></button></footer>`);

  document.querySelectorAll("img[data-logo]").forEach(i => i.addEventListener("error", () => { i.style.display = "none"; }));

  const hd = document.querySelector(".hd"), bg = hd.querySelector(".burger");
  bg.addEventListener("click", () => { const o = hd.classList.toggle("open"); bg.setAttribute("aria-expanded", o); });
  hd.querySelectorAll(".dd > button").forEach(b => b.addEventListener("click", () => b.parentElement.classList.toggle("open")));

  document.getElementById("login").addEventListener("click", async () => {
    const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" });
    try { await signInWithPopup(auth, p); }
    catch (e) { if (e.code !== "auth/popup-closed-by-user") { try { await signInWithRedirect(auth, p); } catch { alert("Connexion impossible."); } } }
  });
  document.getElementById("logout").addEventListener("click", () => signOut(auth));

  const ab = document.getElementById("animBtn");
  const paintAnim = () => { ab.textContent = "Animations : " + (document.documentElement.dataset.anim === "on" ? "activées" : "désactivées"); };
  ab.addEventListener("click", () => {
    const on = document.documentElement.dataset.anim !== "on";
    store.set("konoha_anim", on ? "on" : "off");
    document.documentElement.dataset.anim = on ? "on" : "off";
    paintAnim();
  });
  paintAnim();
}

function paintAuth(u) {
  const who = document.getElementById("who"); if (!who) return;
  who.textContent = u ? (u.displayName || u.email || "").slice(0, 40) + (role ? " · " + role : "") : "";
  document.getElementById("login").hidden = !!u;
  document.getElementById("logout").hidden = !u;
}

/* ── Feuilles qui tombent + shuriken occasionnel (figées si animations réduites) ── */
function stars() {
  const c = document.createElement("canvas"); c.id = "stars"; c.setAttribute("aria-hidden", "true");
  document.body.prepend(c);
  const x = c.getContext("2d"), COLS = ["255,122,26", "224,90,0", "95,191,106", "255,170,70"];
  let W, H, L = [], Sh = [], tm = 0, running = false;
  const on = () => document.documentElement.dataset.anim === "on";
  const leaf = any => ({ x: Math.random() * W, y: any ? Math.random() * H : -20, r: Math.random() * 5 + 5, vy: Math.random() * .7 + .35, p: Math.random() * 6.3, ps: Math.random() * .012 + .006, dr: Math.random() * .5 + .1, rot: Math.random() * 6.3, vr: (Math.random() - .5) * .03, a: Math.random() * .4 + .35, col: COLS[Math.floor(Math.random() * COLS.length)] });
  const init = () => { W = c.width = innerWidth; H = c.height = innerHeight; L = Array.from({ length: W < 600 ? 22 : 40 }, () => leaf(true)); };
  const drawLeaf = l => { x.save(); x.translate(l.x, l.y); x.rotate(l.rot); x.fillStyle = `rgba(${l.col},${l.a})`; x.beginPath(); x.moveTo(0, -l.r); x.quadraticCurveTo(l.r * .8, 0, 0, l.r); x.quadraticCurveTo(-l.r * .8, 0, 0, -l.r); x.fill(); x.restore(); };
  const drawShuriken = s => { x.save(); x.translate(s.x, s.y); x.rotate(s.rot); x.fillStyle = "rgba(200,215,225,.85)"; x.beginPath();
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; x.lineTo(Math.cos(a) * s.z, Math.sin(a) * s.z); x.lineTo(Math.cos(a + Math.PI / 4) * s.z * .28, Math.sin(a + Math.PI / 4) * s.z * .28); }
    x.closePath(); x.fill(); x.restore(); };
  const draw = () => {
    x.clearRect(0, 0, W, H);
    for (const l of L) { if (on()) { l.p += l.ps; l.x += Math.sin(l.p) * .6 + l.dr; l.y += l.vy; l.rot += l.vr; if (l.y > H + 20 || l.x > W + 20) Object.assign(l, leaf(false), { x: Math.random() * W * .9 - 20 }); } drawLeaf(l); }
    if (on()) {
      if (++tm > 420 + Math.random() * 400) { Sh.push({ x: -30, y: Math.random() * H * .5, vx: 10, vy: 2 + Math.random() * 3, rot: 0, z: 10 }); tm = 0; }
      Sh = Sh.filter(s => { s.x += s.vx; s.y += s.vy; s.rot += .45; drawShuriken(s); return s.x < W + 40 && s.y < H + 40; });
      running = true; requestAnimationFrame(draw);
    } else running = false;
  };
  addEventListener("resize", () => { init(); if (!running) draw(); });
  document.addEventListener("click", e => { if (e.target.id === "animBtn") setTimeout(() => { if (!running) draw(); }, 0); });
  init(); draw();
}

/* ── Écran d'initialisation : une seule fois par session, ignorable ── */
function boot() {
  if (!animOn() || sessionStorage.getItem("konoha_boot")) return;
  try { sessionStorage.setItem("konoha_boot", "1"); } catch {}
  const el = document.createElement("div");
  el.id = "boot"; el.setAttribute("role", "status");
  el.innerHTML = `<span class="lf" aria-hidden="true"></span><div class="bt">${esc(SITE.brand)}</div><div class="bl"></div><div class="bb"><i></i></div><p>Clic ou touche pour passer</p>`;
  document.body.append(el);
  const L = ["CONCENTRATION DU CHAKRA...", "VÉRIFICATION DU BANDEAU FRONTAL...", "OUVERTURE DE LA GRANDE PORTE...", "BIENVENUE À KONOHA."];
  const log = el.querySelector(".bl"), bar = el.querySelector("i");
  let n = 0, done = false, t;
  const end = () => {
    if (done) return; done = true; clearInterval(t);
    el.classList.add("out"); setTimeout(() => el.remove(), 650);
    removeEventListener("keydown", end);
  };
  t = setInterval(() => {
    if (n < L.length) { const d = document.createElement("div"); d.textContent = L[n++]; log.append(d); bar.style.width = (n / L.length * 100) + "%"; }
    else end();
  }, 650);
  el.addEventListener("click", end);
  addEventListener("keydown", end);
  setTimeout(end, 6000); /* sécurité : jamais plus de 6 s */
}

mount();
stars();
boot();
