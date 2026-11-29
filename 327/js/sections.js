import { db, esc, onRole, getRole } from "./app.js";
import { SITE } from "./config.js";
import { collection, query, orderBy, onSnapshot, addDoc, updateDoc, deleteDoc, doc, writeBatch }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

/* Une seule logique pour discipline.html, promotions.html et formations.html.
   Collection et options viennent des attributs data-* de <main>. */
const M = document.querySelector("main"), COL = SITE.prefix + M.dataset.col;
const $ = s => document.querySelector(s);
const list = $("#list"), toc = $("#toc"), count = $("#count"), note = $("#note"), form = $("#dForm"), f = $("#f");
let docs = [], q = "", editId = null;
const say = (m, ok) => { note.textContent = m; note.className = "note " + (ok ? "ok" : "err"); };

/* Contenu : tout est échappé, seules quelques balises simples sont réautorisées
   (<strong>, <b>, <em>, <i>, <code>, <br> et <a href="https://…">). */
const rich = s => esc(s)
  .replace(/&lt;(\/?)(strong|b|em|i|code)&gt;/gi, "<$1$2>")
  .replace(/&lt;br\s*\/?&gt;/gi, "<br>")
  .replace(/&lt;a href=&quot;(https?:\/\/[^\s"<>]+?)&quot;&gt;(.*?)&lt;\/a&gt;/gi, '<a href="$1" target="_blank" rel="noopener noreferrer">$2</a>');

onSnapshot(query(collection(db, COL), orderBy("ordre")),
  s => { docs = s.docs.map(d => ({ id: d.id, ...d.data() })); render(); },
  e => { list.innerHTML = `<p class="empty">Impossible de charger le contenu (${esc(e.code || e.message)}).</p>`; });

function block(d, i) {
  const items = Array.isArray(d.items) ? d.items : [], cols = String(d.cols || "").trim();
  let h = d.subtitle ? `<h4 class="sb">${rich(d.subtitle)}</h4>` : "";
  if (d.type === "table" || (d.type === "mixed" && cols)) {
    h += `<div class="tw"><table><thead><tr>${cols.split("|").map(c => `<th>${rich(c.trim())}</th>`).join("")}</tr></thead><tbody>
      ${items.map(r => `<tr>${String(r).split("|").map(c => `<td>${rich(c.trim())}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  } else if (items.length) h += `<ul>${items.map(x => `<li>${rich(x)}</li>`).join("")}</ul>`;
  if (d.note) h += `<div class="nt">${rich(d.note)}</div>`;
  if (d.extra) h += `<p class="ex">${rich(d.extra)}</p>`;
  const adm = getRole() ? `<div class="ab">${q ? "" : `<button type="button" data-m="-1:${i}" aria-label="Monter">▲</button><button type="button" data-m="1:${i}" aria-label="Descendre">▼</button>`}<button type="button" data-e="${esc(d.id)}">✎ Modifier</button><button type="button" data-d="${esc(d.id)}">✕ Supprimer</button></div>` : "";
  return `<section class="sec" id="s-${esc(d.id)}"><header><span class="nb">${esc(d.number || "00")}</span><h3>${esc(d.title)}</h3></header>${h}${adm}</section>`;
}

function render() {
  const hay = d => [d.title, d.subtitle, d.note, d.extra, d.cols, ...(Array.isArray(d.items) ? d.items : [])].join(" ").toLowerCase();
  const shown = docs.map((d, i) => ({ d, i })).filter(o => !q || hay(o.d).includes(q));
  count.textContent = `${shown.length} / ${docs.length} section${docs.length > 1 ? "s" : ""}`;
  toc.innerHTML = shown.map(o => `<a href="#s-${esc(o.d.id)}">${esc(o.d.title)}</a>`).join("");
  list.innerHTML = shown.length ? shown.map(o => block(o.d, o.i)).join("")
    : `<p class="empty">${docs.length ? "Aucun résultat." : (M.dataset.empty || "Contenu à venir.")}</p>`;
}
$("#q").addEventListener("input", e => { q = e.target.value.trim().toLowerCase(); render(); });

/* Administration */
list.addEventListener("click", async e => {
  if (!getRole()) return;
  const ed = e.target.closest("[data-e]"), de = e.target.closest("[data-d]"), mv = e.target.closest("[data-m]");
  if (ed) return edit(ed.dataset.e);
  if (de) {
    const d = docs.find(x => x.id === de.dataset.d);
    if (!confirm(`Supprimer définitivement « ${d?.title || "cette section"} » ?`)) return;
    try { await deleteDoc(doc(db, COL, de.dataset.d)); say("Section supprimée.", 1); } catch (err) { say("Erreur : " + (err.code || err.message)); }
  }
  if (mv) {
    const [dir, i] = mv.dataset.m.split(":").map(Number), j = i + dir;
    if (j < 0 || j >= docs.length) return;
    let a = docs[i], c = docs[j], oa = +a.ordre || 0, oc = +c.ordre || 0;
    if (oa === oc) { oa = i; oc = j; }
    try { const b = writeBatch(db); b.update(doc(db, COL, a.id), { ordre: oc }); b.update(doc(db, COL, c.id), { ordre: oa }); await b.commit(); }
    catch (err) { say("Erreur : " + (err.code || err.message)); }
  }
});

function edit(id) {
  const d = id ? docs.find(x => x.id === id) : null; editId = id || null;
  $("#fTitle").textContent = d ? "Modifier la section" : "Nouvelle section";
  f.number.value = d?.number || String(docs.length + 1).padStart(2, "0");
  f.title.value = d?.title || ""; f.type.value = d?.type || "list"; f.cols.value = d?.cols || "";
  f.subtitle.value = d?.subtitle || ""; f.note2.value = d?.note || "";
  f.items.value = (Array.isArray(d?.items) ? d.items : []).join("\n"); f.extra.value = d?.extra || "";
  f.ordre.value = d?.ordre ?? (Math.max(0, ...docs.map(x => +x.ordre || 0)) + 1);
  $("#fNote").textContent = ""; showCols(); form.showModal();
}
const showCols = () => { $("#colsRow").hidden = f.type.value === "list"; };
f.type.addEventListener("change", showCols);
$("#add").addEventListener("click", () => edit(null));
$("#cancel").addEventListener("click", () => form.close());

f.addEventListener("submit", async e => {
  e.preventDefault();
  if (!getRole()) return;
  const data = {
    number: f.number.value.trim().slice(0, 8), title: f.title.value.trim().slice(0, 100), type: f.type.value,
    cols: f.cols.value.trim().slice(0, 300), subtitle: f.subtitle.value.trim().slice(0, 200),
    note: f.note2.value.trim().slice(0, 1500), extra: f.extra.value.trim().slice(0, 500),
    items: f.items.value.split("\n").map(s => s.trim().slice(0, 700)).filter(Boolean).slice(0, 200),
    ordre: parseInt(f.ordre.value, 10) || 0
  };
  if (!data.title) { $("#fNote").textContent = "Le titre est obligatoire."; return; }
  const b = $("#save"); b.disabled = true;
  try {
    if (editId) await updateDoc(doc(db, COL, editId), data); else await addDoc(collection(db, COL), data);
    form.close(); say(editId ? "Section mise à jour." : "Section ajoutée.", 1);
  } catch (err) { $("#fNote").textContent = "Erreur : " + (err.code || err.message); }
  finally { b.disabled = false; }
});

onRole(r => { document.querySelectorAll("[data-admin]").forEach(el => { el.hidden = !r; }); render(); });
