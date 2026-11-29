import { db } from "./app.js";
import { SITE } from "./config.js";
import { collection, getCountFromServer } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

getCountFromServer(collection(db, SITE.prefix + "escouades"))
  .then(s => { document.getElementById("nUnits").textContent = String(s.data().count); })
  .catch(() => { /* lecture refusée ou hors ligne : on laisse « – » */ });
