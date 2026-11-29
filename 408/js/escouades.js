import { db, esc, safeColor, safeUrl, onRole, getRole } from "./app.js";
import { collection, query, orderBy, onSnapshot, addDoc, updateDoc, deleteDoc, doc }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { SITE } from "./config.js";

const $ = s => document.querySelector(s);
const grid = $("#grid"), count = $("#count"), note = $("#note"), view = $("#dView"), form = $("#dForm"), f = $("#f");
const COL = SITE.prefix + "escouades";
let units = [], q = "", editId = null;

const say = (m, ok) => { note.textContent = m; note.className = "note " + (ok ? "ok" : "err"); };

onSnapshot(query(collection(db, COL), orderBy("ordre")),
  s => { units = s.docs.map(d => ({ id: d.id, ...d.data() })); render(); },
  e => { grid.innerHTML = `<p class="empty">Impossible de charger les escouades (${esc(e.code || e.message)}).</p>`; });

function render() {
  const list = units.filter(u => `${u.title} ${u.role}`.toLowerCase().includes(q));
  count.textContent = `${list.length} / ${units.length} unité${units.length > 1 ? "s" : ""}`;
  if (!list.length) {
    grid.innerHTML = `<p class="empty">${units.length ? "Aucun résultat." : "Aucune escouade enregistrée pour l’instant."}</p>`;
    return;
  }
  grid.innerHTML = list.map(u => {
    const img = safeUrl(u.img);
    const ini = String(u.title || "").replace(/Escouade|Compagnie|Brigade|Division|Bataillon/gi, "").trim().slice(0, 4);
    return `<div class="card" tabindex="0" data-id="${esc(u.id)}" style="--a:${safeColor(u.color)}">
      ${getRole() ? `<span class="adm"><button type="button" data-e="${esc(u.id)}" aria-label="Modifier">✎</button><button type="button" data-d="${esc(u.id)}" aria-label="Supprimer">✕</button></span>` : ""}
      <div class="ci">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : `<span>${esc(ini)}</span>`}</div>
      <h3>${esc(u.title)}</h3><p>${esc(u.role) || "&nbsp;"}</p></div>`;
  }).join("");
}

$("#q").addEventListener("input", e => { q = e.target.value.trim().toLowerCase(); render(); });

/* Fiche détaillée */
function open(u) {
  view.style.setProperty("--a", safeColor(u.color));
  const img = safeUrl(u.img), spec = safeUrl(u.specUrl);
  view.innerHTML = `<h2>${esc(u.title)}</h2><p class="rl">${esc(u.role)}</p>
    ${img ? `<img src="${esc(img)}" alt="" style="width:100%;border-radius:12px;margin-bottom:1rem">` : ""}
    ${u.desc ? `<p class="ds">${esc(u.desc)}</p>` : `<p class="ds" style="color:var(--mut)">Description à renseigner.</p>`}
    ${u.modality ? `<p class="ds">Modalité : ${esc(u.modality)}</p>` : ""}
    ${u.ref ? `<p class="ds">Référence recrutement : ${esc(u.ref)}</p>` : ""}
    <div class="row">${spec ? `<a class="btn g" href="${esc(spec)}" target="_blank" rel="noopener noreferrer">${esc(u.specLabel || "Voir la spécialisation")}</a>` : ""}<button class="btn" type="button" data-x>Fermer</button></div>`;
  view.showModal();
}
view.addEventListener("click", e => { if (e.target === view || e.target.closest("[data-x]")) view.close(); });

/* Clics sur la grille (délégation) */
grid.addEventListener("click", e => {
  const ed = e.target.closest("[data-e]"), de = e.target.closest("[data-d]");
  if (ed) return edit(ed.dataset.e);
  if (de) return remove(de.dataset.d);
  const c = e.target.closest(".card"); if (c) open(units.find(u => u.id === c.dataset.id));
});
grid.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.classList.contains("card")) e.target.click(); });

/* Administration */
function edit(id) {
  if (!getRole()) return;
  const u = id ? units.find(x => x.id === id) : null;
  editId = id || null;
  $("#fTitle").textContent = u ? "Modifier l'unité" : "Nouvelle unité";
  f.title.value = u?.title || ""; f.role.value = u?.role || ""; f.desc.value = u?.desc || "";
  f.color.value = safeColor(u?.color); f.img.value = u?.img || "";
  f.ordre.value = u?.ordre ?? (Math.max(0, ...units.map(x => +x.ordre || 0)) + 1);
  $("#fNote").textContent = ""; form.showModal();
}
async function remove(id) {
  if (!getRole()) return;
  const u = units.find(x => x.id === id);
  if (!confirm(`Supprimer définitivement « ${u?.title || id} » ?`)) return;
  try { await deleteDoc(doc(db, COL, id)); say("Unité supprimée.", 1); }
  catch (e) { say("Erreur : " + (e.code || e.message)); }
}
$("#add").addEventListener("click", () => edit(null));
$("#cancel").addEventListener("click", () => form.close());

f.addEventListener("submit", async e => {
  e.preventDefault();
  if (!getRole()) return;
  const data = {
    title: f.title.value.trim().slice(0, 80), role: f.role.value.trim().slice(0, 120),
    desc: f.desc.value.trim().slice(0, 2000), color: safeColor(f.color.value),
    img: f.img.value.trim().slice(0, 300), ordre: parseInt(f.ordre.value, 10) || 0
  };
  if (!data.title) { $("#fNote").textContent = "Le nom est obligatoire."; return; }
  if (data.img && !safeUrl(data.img)) { $("#fNote").textContent = "Lien d'image invalide (http, https ou fichier du site)."; return; }
  const btn = $("#save"); btn.disabled = true;
  try {
    if (editId) await updateDoc(doc(db, COL, editId), data); else await addDoc(collection(db, COL), data);
    form.close(); say(editId ? "Unité mise à jour." : "Unité ajoutée.", 1);
  } catch (err) { $("#fNote").textContent = "Erreur : " + (err.code || err.message); }
  finally { btn.disabled = false; }
});

onRole(r => { document.querySelectorAll("[data-admin]").forEach(el => { el.hidden = !r; }); render(); });
