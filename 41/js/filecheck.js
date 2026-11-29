/* Prévient quand le site est ouvert en double-clic (file://) : les modules JavaScript et la connexion
   ne fonctionnent qu'à travers un serveur (GitHub Pages ou LANCER.bat). */
if (location.protocol === "file:") {
  document.addEventListener("DOMContentLoaded", () => {
    const b = document.createElement("div");
    b.style.cssText = "position:fixed;z-index:10000;left:0;right:0;top:0;padding:.8rem 1rem;background:#ff6b5c;color:#fff;font:600 14px/1.4 sans-serif;text-align:center";
    b.textContent = "Page ouverte en double-clic : le menu et la connexion ne marchent pas. Lance LANCER.bat (ou mets le site sur GitHub Pages).";
    document.body.prepend(b);
  });
}
