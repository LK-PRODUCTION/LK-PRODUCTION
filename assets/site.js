/* LK PRODUCTION — script commun à toutes les pages.
   Le contenu vient des fichiers du dossier /data (mis à jour automatiquement depuis le Google Sheet). */

const PAGES = [
  ["index.html", "Accueil"],
  ["productions.html", "Productions"],
  ["beats.html", "Beats"],
  ["concepts.html", "Concepts"],
  ["services.html", "Services"],
  ["artistes.html", "Artistes"],
  ["statistiques.html", "Mes statistiques"],
  ["contact.html", "Contact"],
];

const ICONE_WA = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3C8.8 3 3 8.7 3 15.8c0 2.5.7 4.9 2 7L3 29l6.4-2c2 1.1 4.3 1.7 6.6 1.7 7.2 0 13-5.7 13-12.8S23.2 3 16 3zm0 23.4c-2.1 0-4.1-.6-5.9-1.6l-.4-.3-3.8 1.2 1.2-3.7-.3-.4a10.4 10.4 0 0 1-1.7-5.8C5.1 9.9 10 5.2 16 5.2s10.9 4.7 10.9 10.6S22 26.4 16 26.4zm6-7.9c-.3-.2-1.9-1-2.2-1.1-.3-.1-.5-.2-.7.2l-1 1.2c-.2.2-.4.2-.7.1-.3-.2-1.4-.5-2.6-1.6-1-.9-1.6-1.9-1.8-2.2-.2-.3 0-.5.1-.7l.5-.6.3-.5v-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.7s1.2 3.2 1.4 3.4c.2.2 2.4 3.6 5.8 5 .8.4 1.4.6 1.9.7.8.3 1.6.2 2.2.1.7-.1 1.9-.8 2.2-1.5.3-.7.3-1.4.2-1.5-.1-.1-.3-.2-.6-.4z"/></svg>';

let SITE = null;
const fcfa = (n) => new Intl.NumberFormat("fr-FR").format(Number(n) || 0) + " " + (SITE?.devise || "FCFA");
const nombre = (n) => (n === null || n === undefined || n === "") ? "—" : new Intl.NumberFormat("fr-FR", { notation: Number(n) >= 100000 ? "compact" : "standard", maximumFractionDigits: 1 }).format(Number(n));
const dateFr = (d) => d ? new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const lienWA = (message) => `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(message)}`;

async function charger(nom) {
  const r = await fetch(`data/${nom}.json?v=${Date.now().toString().slice(0, -5)}`);
  return r.ok ? r.json() : null;
}

function idYouTube(url) {
  if (!url) return null;
  const m = String(url).match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
  return m ? m[1] : null;
}
function embedSpotify(url) {
  const m = String(url || "").match(/open\.spotify\.com\/(track|album|artist|playlist)\/(\w+)/);
  return m ? `https://open.spotify.com/embed/${m[1]}/${m[2]}` : null;
}
function lecteur(item, lien) {
  const yt = idYouTube(lien ?? item.youtube);
  if (yt && (item.prix !== undefined || item.categorie)) return `<button type="button" class="yt-facade" data-yt="${yt}" aria-label="Écouter ${esc(item.nom || item.titre)}"><img loading="lazy" src="https://i.ytimg.com/vi/${yt}/hqdefault.jpg" alt="" onerror="this.remove()"><span class="play"></span></button>`;
  if (yt) return `<iframe class="media" referrerpolicy="strict-origin-when-cross-origin" loading="lazy" src="https://www.youtube-nocookie.com/embed/${yt}" title="${esc(item.titre || item.nom)}" allow="encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
  const sp = embedSpotify(lien ?? item.spotify);
  if (sp) return `<iframe style="border-radius:12px;border:0;width:100%" height="152" loading="lazy" src="${sp}" allow="encrypted-media"></iframe>`;
  if (lien && /\.(mp3|wav|ogg|m4a)(\?|$)/i.test(lien)) return `<audio controls preload="none" src="${esc(lien)}"></audio>`;
  return `<div class="vide">Extrait bientôt disponible</div>`;
}

/* ---------- En-tête et pied de page ---------- */
function entete() {
  const ici = location.pathname.split("/").pop() || "index.html";
  const logo = SITE.logo ? `<img src="${esc(SITE.logo)}" alt="Logo LK PRODUCTION">` : `<span class="pastille">LK</span>`;
  document.body.insertAdjacentHTML("afterbegin", `
    <header class="entete"><div class="conteneur">
      <a class="logo" href="index.html">${logo}<span>LK PRODUCTION</span></a>
      <ul class="menu">${PAGES.map(([h, t]) => `<li><a href="${h}" ${h === ici ? 'aria-current="page"' : ""}>${t}</a></li>`).join("")}</ul>
    </div></header>`);
  const nav = document.getElementById("nav-accueil");
  if (nav) nav.innerHTML = PAGES.map(([h, t]) => `<a href="${h}" ${h === ici ? 'aria-current="page"' : ""}>${t}</a>`).join("");
  document.querySelector(".menu [aria-current]")?.scrollIntoView({ inline: "center", block: "nearest" });

  document.body.insertAdjacentHTML("beforeend", `
    <div class="volet-fond" hidden></div>
    <div class="volet" id="volet" role="dialog" aria-modal="true" aria-labelledby="volet-titre" hidden>
      <button class="volet-fermer" type="button" aria-label="Fermer">✕</button>
      <div class="volet-etape" data-etape="choix">
        <h3 id="volet-titre">Comment pouvons-nous t'aider&nbsp;?</h3>
        <button type="button" class="volet-choix" data-aller="devis"><span class="ico">${ICONES.devis}</span><span><strong>Faire un devis</strong><small>Choisis tes services, le total se calcule, puis envoie-le sur WhatsApp</small></span></button>
        <button type="button" class="volet-choix" data-aller="contact"><span class="ico">${ICONES.bulle}</span><span><strong>Poser une question / Contacter</strong><small>Écris-nous directement sur WhatsApp</small></span></button>
        <button type="button" class="volet-choix" data-aller="avis"><span class="ico">${ICONES.etoile}</span><span><strong>Donner mon avis</strong><small>Une note, une idée d'amélioration ou une erreur à signaler sur le site</small></span></button>
      </div>
      <div class="volet-etape" data-etape="devis" hidden>
        <button type="button" class="volet-retour" data-aller="choix">← Retour</button>
        <h3>Un devis pour quoi ?</h3>
        <div class="volet-cats" id="volet-cats"></div>
      </div>
      <div class="volet-etape" data-etape="contact" hidden>
        <button type="button" class="volet-retour" data-aller="choix">← Retour</button>
        <h3>Nous contacter</h3>
        <label>Ton prénom <span class="meta">(facultatif)</span><input id="wa-nom" type="text" autocomplete="given-name"></label>
        <label>Ton message <span class="meta">(facultatif)</span><textarea id="wa-msg" rows="3" placeholder="Ex. : Je voudrais réserver une session studio"></textarea></label>
        <a class="btn" id="wa-envoyer" target="_blank" rel="noopener">${ICONE_WA} Contacter sur WhatsApp</a>
      </div>
      <div class="volet-etape" data-etape="avis" hidden>
        <button type="button" class="volet-retour" data-aller="choix">← Retour</button>
        <h3>Ton avis compte</h3>
        <div class="avis-type" role="radiogroup" aria-label="Type de message">
          ${["Avis", "Suggestion", "Erreur à signaler"].map((t, i) => `<label><input type="radio" name="avis-type" value="${t}" ${i ? "" : "checked"}>${t}</label>`).join("")}
        </div>
        <div class="etoiles" role="radiogroup" aria-label="Ta note">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-note="${n}" aria-label="${n} sur 5">${ICONES.etoile}</button>`).join("")}</div>
        <label>Ton message<textarea id="avis-msg" rows="3" placeholder="Ex. : J'aimerais pouvoir écouter les beats en entier"></textarea></label>
        <label>Ton prénom <span class="meta">(facultatif)</span><input id="avis-nom" type="text" autocomplete="given-name"></label>
        <a class="btn" id="avis-envoyer" target="_blank" rel="noopener">${ICONE_WA} Envoyer mon avis</a>
      </div>
    </div>
    <button type="button" class="wa-flottant" aria-label="Contacter sur WhatsApp" aria-haspopup="dialog" aria-controls="volet" aria-expanded="false"><span class="wa-rond">${ICONE_WA}</span><span class="wa-texte"><small>Une question ? Un devis ?</small>Contacter sur WhatsApp</span></button>
    <footer class="pied"><div class="conteneur">
      <div><strong>LK PRODUCTION</strong> · LK Beatz · Label · Studio<br>WhatsApp +241 62 91 08 76 · <a href="mailto:${esc(SITE.email)}">${esc(SITE.email)}</a><br>© ${new Date().getFullYear()} LK PRODUCTION</div>
      <div class="reseaux">${liensReseaux(SITE.reseaux.lk_production)}</div>
      <button type="button" class="btn petit contour" id="pied-avis">${ICONES.etoile} Donner mon avis</button>
    </div></footer>`);
  voletWhatsApp();
  mesures();
}
/* Statistiques de visite (GoatCounter, gratuit, sans cookies) :
   compte les pages vues, affiche le total en bas de page et compte les clics WhatsApp. */
function mesures() {
  const id = SITE.google_analytics; // ex. G-ABC123XYZ
  if (!/^G-\w+$/.test(id || "")) return;
  const s = document.createElement("script");
  s.async = true; s.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
  document.head.appendChild(s);
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  gtag("js", new Date());
  gtag("config", id);
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="https://wa.me"]');
    if (!a) return;
    const quoi = a.id === "envoyer" ? "devis" : a.id === "wa-envoyer" ? "contact" : a.id === "avis-envoyer" ? "avis" : /Licence|Exclusif/.test(a.textContent) ? "beat" : "lien";
    gtag("event", "clic_whatsapp", { page: document.body.dataset.page || "page", type: quoi, texte: a.textContent.trim().slice(0, 100) });
  });
}
function voletWhatsApp() {
  const volet = document.getElementById("volet"), fond = document.querySelector(".volet-fond"), bouton = document.querySelector(".wa-flottant");
  const etape = (n) => volet.querySelectorAll(".volet-etape").forEach((e) => (e.hidden = e.dataset.etape !== n));
  const ouvrir = () => { etape("choix"); volet.hidden = fond.hidden = false; requestAnimationFrame(() => volet.classList.add("ouvert")); volet.querySelector(".volet-choix").focus(); };
  const fermer = () => { volet.classList.remove("ouvert"); fond.hidden = true; setTimeout(() => (volet.hidden = true), 250); bouton.focus(); };
  const majLien = () => {
    const nom = document.getElementById("wa-nom").value.trim(), msg = document.getElementById("wa-msg").value.trim();
    document.getElementById("wa-envoyer").href = lienWA(`Bonjour LK PRODUCTION${nom ? `, je suis ${nom}` : ""}. Je vous contacte depuis votre site.${msg ? "\n" + msg : ""}`);
  };
  let note = 0;
  const majAvis = () => {
    const type = volet.querySelector('input[name="avis-type"]:checked').value, msg = document.getElementById("avis-msg").value.trim(), nom = document.getElementById("avis-nom").value.trim();
    volet.querySelectorAll(".etoiles button").forEach((b) => b.classList.toggle("on", +b.dataset.note <= note));
    document.getElementById("avis-envoyer").href = lienWA(`Bonjour LK PRODUCTION${nom ? `, je suis ${nom}` : ""}. ${type === "Avis" ? "Voici mon avis sur votre site" : type === "Suggestion" ? "J'ai une suggestion pour votre site" : "Je signale une erreur sur votre site"} :${note ? `\nNote : ${note}/5` : ""}${msg ? "\n" + msg : ""}\n(page : ${document.title})`);
  };
  volet.querySelector(".etoiles").addEventListener("click", (e) => { const b = e.target.closest("[data-note]"); if (b) { note = +b.dataset.note; majAvis(); } });
  volet.addEventListener("input", majAvis);
  document.getElementById("avis-envoyer").addEventListener("click", () => setTimeout(fermer, 300));
  document.getElementById("pied-avis").addEventListener("click", () => { ouvrir(); etape("avis"); majAvis(); document.getElementById("avis-msg").focus(); });
  bouton.addEventListener("click", () => { const o = volet.hidden; o ? ouvrir() : fermer(); bouton.setAttribute("aria-expanded", o); });
  fond.addEventListener("click", fermer);
  volet.querySelector(".volet-fermer").addEventListener("click", fermer);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !volet.hidden) fermer(); });
  volet.addEventListener("input", majLien);
  document.getElementById("wa-envoyer").addEventListener("click", () => setTimeout(fermer, 300));
  volet.addEventListener("click", (e) => {
    if (e.target.closest("#volet-cats a") && document.body.dataset.page === "services") setTimeout(fermer, 50);
    const cible = e.target.closest("[data-aller]")?.dataset.aller;
    if (!cible) return;
    if (cible === "devis") {
      etape("devis");
      charger("services").then((l) => {
        const cats = [...new Set((l || []).map((x) => x.categorie))];
        document.getElementById("volet-cats").innerHTML = cats.map((c) => `<a href="services.html#devis-${slug(c)}"><span class="ico">${ICONES_CAT[c] || ICONES.note}</span>${esc(c)}</a>`).join("") +
          `<a class="complet" href="services.html#devis-complet"><span class="ico">${ICONES.couches}</span>Devis complet ou plusieurs services</a>`;
      });
    } else { etape(cible); if (cible === "contact") { majLien(); document.getElementById("wa-nom").focus(); } if (cible === "avis") { majAvis(); document.getElementById("avis-msg").focus(); } }
  });
  majLien();
}
function liensReseaux(obj, chiffres) {
  const abonnes = (n) => { const c = chiffres?.[n.toLowerCase()]?.abonnes; return c ? `<span class="abonnes">${compact(c)} abonnés</span>` : ""; };
  return Object.entries(obj || {}).filter(([, u]) => u).map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}${abonnes(n)}</a>`).join("");
}
/* 1250 → « 1,2 k », 2 300 000 → « 2,3 M » */
function compact(n) {
  n = Number(n);
  const f = (x, u) => (x >= 10 ? Math.round(x) : Math.round(x * 10) / 10).toString().replace(".", ",") + " " + u;
  return n >= 1e6 ? f(n / 1e6, "M") : n >= 1e4 ? f(n / 1e3, "k") : n.toLocaleString("fr-FR");
}

/* Vues, J'aime et commentaires d'une vidéo (remplis chaque nuit par le robot) */
function engagement(x) {
  const ic = {
    vues: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    likes: '<path d="M7 10v11H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h3zm0 0 4-7a2.5 2.5 0 0 1 3 2.6L13.5 10H19a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.8 21H7"/>',
    commentaires: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
  };
  const noms = { vues: "vues", likes: "J'aime", commentaires: "commentaires" };
  const l = Object.keys(ic).filter((k) => x && x[k] != null && x[k] !== "").map((k) => `<span title="${nombre(x[k])} ${noms[k]}">${svg(ic[k])}${compact(x[k])}</span>`);
  return l.length ? `<span class="engagement">${l.join("")}</span>` : "";
}

/* ---------- Rendus réutilisables ---------- */
function carteProduction(p) {
  const liens = [p.youtube && `<a class="btn petit" href="${esc(p.youtube)}" target="_blank" rel="noopener">YouTube</a>`,
                 p.spotify && `<a class="btn petit contour" href="${esc(p.spotify)}" target="_blank" rel="noopener">Spotify</a>`].filter(Boolean).join("");
  const visuel = (idYouTube(p.youtube) || embedSpotify(p.spotify)) ? lecteur(p) : (p.pochette ? `<img class="pochette" src="${esc(p.pochette)}" alt="Pochette ${esc(p.titre)}">` : lecteur(p));
  return `<article class="carte">${visuel}${p.etiquette ? `<div><span class="etiquette">${esc(p.etiquette)}</span></div>` : ""}<h3>${esc(p.titre)}</h3><div class="meta">${esc(p.artiste)} · ${dateFr(p.date)}</div>${p.prestation ? `<div class="meta">Par LK Beatz : ${esc(p.prestation)}</div>` : ""}${engagement(p)}<div class="bas">${liens}</div></article>`;
}
function carteBeat(b) {
  const dispo = String(b.disponible || "oui").toLowerCase() !== "non";
  const msg = (lic, prix) => `Bonjour LK Beatz, je suis intéressé par le beat « ${b.nom} » en ${lic} (${fcfa(prix)}), vu sur votre site.`;
  const boutons = dispo ? [
      b.prix && `<a class="btn petit" href="${lienWA(msg("licence d'utilisation MP3", b.prix))}" target="_blank" rel="noopener">${ICONE_WA} Licence MP3 · ${fcfa(b.prix)}</a>`,
      b.prix_exclusif && `<a class="btn petit contour" href="${lienWA(msg("licence exclusive WAV", b.prix_exclusif))}" target="_blank" rel="noopener">Exclusif WAV · ${fcfa(b.prix_exclusif)}</a>`,
    ].filter(Boolean).join("") || `<a class="btn petit" href="${lienWA(`Bonjour LK Beatz, je suis intéressé par le beat « ${b.nom} », vu sur votre site.`)}" target="_blank" rel="noopener">${ICONE_WA} Prix sur WhatsApp</a>`
    : `<span class="vendu">Vendu</span>`;
  return `<article class="carte">${lecteur(b, b.extrait)}
    <div><span class="etiquette">${esc(b.style)}</span> ${b.bpm ? `<span class="meta">· ${esc(b.bpm)} BPM</span>` : ""}</div>
    <h3>${esc(b.nom)}</h3>${b.type ? `<div class="meta">Type ${esc(b.type)}</div>` : ""}${b.producteur ? `<div class="meta">Prod by ${esc(b.producteur)}</div>` : ""}${engagement(b)}
    <div class="bas">${boutons}</div></article>`;
}
const prixService = (x) => `${x.a_partir_de ? "À partir de " : ""}${fcfa(x.prix)}`;
const svg = (d) => `<svg class="icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONES = {
  micro: svg('<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10v1a7 7 0 0 1-14 0v-1"/><path d="M12 18v4"/><path d="M8 22h8"/>'),
  reglages: svg('<path d="M4 21v-7"/><path d="M4 10V3"/><path d="M12 21v-9"/><path d="M12 8V3"/><path d="M20 21v-5"/><path d="M20 12V3"/><path d="M2 14h4"/><path d="M10 8h4"/><path d="M18 16h4"/>'),
  etoile: svg('<path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>'),
  maison: svg('<path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>'),
  piano: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 4v10"/><path d="M12 4v10"/><path d="M16 4v10"/><path d="M8 14v6"/><path d="M16 14v6"/><path d="M12 14v6"/>'),
  globe: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18"/><path d="M12 3a14 14 0 0 0 0 18"/>'),
  fusee: svg('<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>'),
  note: svg('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'),
  couches: svg('<path d="M12 2l10 5-10 5L2 7z"/><path d="M2 12l10 5 10-5"/><path d="M2 17l10 5 10-5"/>'),
  devis: svg('<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6"/><path d="M9 13h6"/><path d="M9 17h4"/>'),
  bulle: svg('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 21l1.9-5.4A8 8 0 1 1 21 12z"/>'),
  cadeau: svg('<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v9H5v-9"/><path d="M12 8S10.5 3 8 3a2.5 2.5 0 0 0 0 5"/><path d="M12 8s1.5-5 4-5a2.5 2.5 0 0 1 0 5"/>'),
};
const ICONES_CAT = { "Prises de voix": ICONES.micro, "Pose, mix et mastering": ICONES.reglages, "Pack beat + mix et mastering": ICONES.etoile, "Session d'enregistrement à domicile": ICONES.maison, "Confection d'instrumental": ICONES.piano, "Distribution": ICONES.globe, "Boost TikTok": ICONES.fusee };
const slug = (t) => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const groupes = (liste) => liste.reduce((g, x) => ((g[x.categorie || "Autres"] ||= []).push(x), g), {});
function chiffre(valeur, label, maj) {
  return `<div class="chiffre"><div class="valeur">${nombre(valeur)}</div><div class="label">${label}</div>${maj ? `<div class="maj">Mis à jour le ${dateFr(maj)}</div>` : ""}</div>`;
}
const trierParDate = (l) => [...(l || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));

/* ---------- Pages ---------- */
const RENDUS = {
  async accueil() {
    const [prods, beats, services, stats] = await Promise.all([charger("productions"), charger("beats"), charger("services"), charger("stats")]);
    document.getElementById("bio-prod").textContent = SITE.bio_lk_production;
    document.getElementById("bio-beatz").textContent = SITE.bio_lk_beatz;
    if (SITE.logo) document.getElementById("grand-logo").innerHTML = `<img src="${esc(SITE.logo)}" alt="Logo LK PRODUCTION">`;
    const s = stats || {};
    const resume = (d) => `<div class="mini">${[["YouTube", d?.youtube?.abonnes], ["TikTok", d?.tiktok?.abonnes], ["Facebook", d?.facebook?.abonnes]].map(([n, v]) => `<div><strong>${nombre(v)}</strong><span>${n}</span></div>`).join("")}</div>`;
    const nbArt = Object.keys(s.artistes || {}).length;
    document.getElementById("chiffres").innerHTML =
      `<a class="carte lien-carte" href="statistiques.html#lk-production"><h3>Chiffres de LK PRODUCTION</h3>${resume(s.lk_production)}<span class="voir">Voir toutes les statistiques →</span></a>` +
      `<a class="carte lien-carte" href="statistiques.html#lk-beatz"><h3>Chiffres de LK Beatz</h3>${resume(s.lk_beatz)}<span class="voir">Voir toutes les statistiques →</span></a>` +
      `<a class="carte lien-carte" href="statistiques.html#artistes"><h3>Chiffres des artistes</h3><p class="meta" style="margin:0">${nbArt} artiste${nbArt > 1 ? "s" : ""} du label LK PRODUCTION. Choisis un artiste pour voir ses chiffres YouTube, TikTok et Facebook.</p><span class="voir">Voir les artistes →</span></a>`;
    document.getElementById("dernieres").innerHTML = trierParDate(prods).slice(0, 3).map(carteProduction).join("");
    document.getElementById("apercu-beats").innerHTML = (beats || []).filter((x) => String(x.disponible).toLowerCase() !== "non").slice(0, 3).map(carteBeat).join("");
    document.getElementById("apercu-services").innerHTML = Object.entries(groupes(services || [])).map(([cat, l]) => `<a class="carte lien-carte" href="services.html"><h3>${esc(cat)}</h3><div class="meta">${l.map((x) => esc(x.service)).join(" · ")}</div><div class="prix">dès ${fcfa(Math.min(...l.map((x) => x.prix)))}</div></a>`).join("");
  },

  async productions() {
    const prods = trierParDate(await charger("productions"));
    const filtres = document.getElementById("filtres");
    const valeurs = (k) => [...new Set(prods.map((p) => p[k]).filter(Boolean))].sort();
    filtres.innerHTML = `<select id="f-etiquette" aria-label="Filtrer par type"><option value="">Tous les types</option>${valeurs("etiquette").map((v) => `<option>${esc(v)}</option>`).join("")}</select>
      <select id="f-artiste" aria-label="Filtrer par artiste"><option value="">Tous les artistes</option>${valeurs("artiste").map((v) => `<option>${esc(v)}</option>`).join("")}</select>`;
    const afficher = () => {
      const e = document.getElementById("f-etiquette").value, a = document.getElementById("f-artiste").value;
      const l = prods.filter((p) => (!e || p.etiquette === e) && (!a || p.artiste === a));
      document.getElementById("liste").innerHTML = l.length ? l.map(carteProduction).join("") : "<p>Aucune sortie pour ce choix.</p>";
    };
    filtres.addEventListener("change", afficher);
    afficher();
  },

  async beats() {
    const beats = (await charger("beats") || []).sort((a, b) => (String(a.disponible).toLowerCase() === "non") - (String(b.disponible).toLowerCase() === "non"));
    const styles = [...new Set(beats.map((b) => b.style).filter(Boolean))].sort((a, b) => beats.filter((x) => x.style === b).length - beats.filter((x) => x.style === a).length);
    const filtres = document.getElementById("filtres"), liste = document.getElementById("liste"), plus = document.getElementById("plus"), compte = document.getElementById("compte");
    let style = "", recherche = "", limite = 12;
    const norm = (t) => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const afficher = () => {
      const l = beats.filter((b) => (!style || b.style === style) && (!recherche || norm(b.nom + " " + b.type + " " + b.style).includes(recherche)));
      liste.innerHTML = l.slice(0, limite).map(carteBeat).join("") || "<p>Aucun beat ne correspond.</p>";
      compte.textContent = `${l.length} beat${l.length > 1 ? "s" : ""}`;
      plus.hidden = l.length <= limite;
      filtres.querySelectorAll("button").forEach((x) => x.classList.toggle("contour", x.dataset.style !== style));
    };
    filtres.innerHTML = [["", "Tous"], ...styles.map((s) => [s, s])].map(([v, t]) => `<button class="btn petit contour" data-style="${esc(v)}">${esc(t)}</button>`).join("");
    filtres.addEventListener("click", (e) => { if (e.target.dataset.style !== undefined) { style = e.target.dataset.style; limite = 12; afficher(); } });
    document.getElementById("recherche").addEventListener("input", (e) => { recherche = norm(e.target.value.trim()); limite = 12; afficher(); });
    plus.addEventListener("click", () => { limite += 12; afficher(); });
    afficher();
  },

  async concepts() {
    const l = await charger("concepts") || [];
    const g = groupes(l);
    const ordre = ["Sessions studio", "Remix", "Mix"];
    const cats = Object.keys(g).sort((a, b) => (ordre.indexOf(a) + 99) % 99 - (ordre.indexOf(b) + 99) % 99);
    document.getElementById("onglets-concepts").innerHTML = cats.map((c) => `<a href="#${slug(c)}">${esc(c)} <span class="meta">(${g[c].length})</span></a>`).join("");
    document.getElementById("liste").innerHTML = cats.map((c) => `<section id="${slug(c)}" class="bloc-concept"><h2 class="cat">${esc(c)}</h2>
      <div class="grille">${g[c].map((x) => `<article class="carte">${lecteur(x, x.youtube)}<h3>${esc(x.titre)}</h3><div class="meta">${esc(x.artiste)}</div>${engagement(x)}
      <div class="bas"><a class="btn petit contour" href="${esc(x.youtube)}" target="_blank" rel="noopener">Voir sur YouTube</a></div></article>`).join("")}</div></section>`).join("");
  },

  async services() {
    const services = await charger("services") || [];
    const zone = document.getElementById("services");
    const ligne = (s, i) => `
      <label class="ligne-service">
        <input type="checkbox" data-i="${i}">
        <div><h3 style="margin:0">${esc(s.service)}</h3>
          ${s.description ? `<div class="meta">${esc(s.description)}</div>` : ""}
          <div class="prix" style="font-size:1rem">${prixService(s)} <span class="meta">/ ${esc(s.unite)}</span>${s.pourcentage ? ` <span class="pourcent">+ ${esc(s.pourcentage)} % des revenus générés par le morceau</span>` : ""}${s.note ? ` <span class="pourcent">${esc(s.note)}</span>` : ""}</div>
          ${s.credit ? `<div class="credit">Crédit obligatoire : ${esc(s.credit)}</div>` : ""}</div>
        <div class="qte"><button type="button" data-moins="${i}" aria-label="Moins">−</button><input type="number" min="1" value="1" data-q="${i}" aria-label="Quantité (${esc(s.unite)})"><button type="button" data-plus="${i}" aria-label="Plus">+</button></div>
      </label>`;
    const D = SITE.distribution;
    if (D) document.getElementById("distribution").innerHTML = `<h2>OFFRES DE DISTRIBUTION</h2><p class="sous-titre">${esc(D.intro)}</p>
      <div class="grille" style="margin-top:1rem">${D.packs.map((p) => `<article class="carte pack"><h3>${esc(p.nom)}</h3><div class="commission"><strong>${esc(p.commission)}</strong> commission LK PRODUCTION</div>
        <ul>${p.lignes.map((l) => `<li>${esc(l)}</li>`).join("")}</ul><div class="mention cadeau">${ICONES.cadeau}<span>${esc(D.cadeau)}</span></div>
        <ul class="avantages">${D.avantages.map((a) => `<li>${esc(a)}</li>`).join("")}</ul></article>`).join("")}</div>
      <p class="meta" style="margin-top:.8rem">Ajoute le pack de ton choix à ton devis ci-dessous.</p>`;
    const g = groupes(services.map((s, i) => ({ ...s, i })));
    const cats = Object.keys(g);
    zone.innerHTML = `
      <p class="etape-titre"><span>1</span> Choisis une ou plusieurs catégories</p>
      <div class="cats">${cats.map((c) => `<button type="button" class="cat-tuile" data-cat="${slug(c)}" aria-pressed="false">
          <span class="ico">${ICONES_CAT[c] || ICONES.note}</span><strong>${esc(c)}</strong><small>dès ${fcfa(Math.min(...g[c].map((x) => x.prix)))}</small><span class="badge" hidden></span></button>`).join("")}
        <button type="button" class="cat-tuile tout" data-cat="*" aria-pressed="false"><span class="ico">${ICONES.couches}</span><strong>Devis complet</strong><small>Voir tous les services</small></button>
      </div>
      <p class="etape-titre" id="etape2" hidden><span>2</span> Coche les services et choisis les quantités</p>
      <p class="meta" id="aide-cat">Tu peux combiner plusieurs catégories : par exemple une prise de voix, un mix et un Boost TikTok dans le même devis.</p>
      ${cats.map((c) => {
        const sous = groupes(g[c].map((x) => ({ ...x, categorie: x.sous_categorie || "" })));
        return `<div class="panneau-cat" data-cat="${slug(c)}" hidden><h2 class="cat"><span class="ico">${ICONES_CAT[c] || ICONES.note}</span>${esc(c)}</h2>
          ${Object.entries(sous).map(([sc, l]) => (sc ? `<h3 class="sous-cat">${esc(sc)}</h3>` : "") + l.map((x) => ligne(x, x.i)).join("")).join("")}</div>`;
      }).join("")}
      <div class="carte" style="margin-top:1.5rem"><h3>Crédits obligatoires</h3>${(SITE.credits || []).map(([c, d]) => `<div><strong>${esc(c)}</strong> ${esc(d)}</div>`).join("")}
       <h3 style="margin-top:.8rem">Licences</h3>${(SITE.licences || []).map(([c, d]) => `<div><strong>${esc(c)}</strong> : ${esc(d)}</div>`).join("")}</div>`;
    const ouvertes = new Set();
    const afficherCats = () => {
      zone.querySelectorAll(".panneau-cat").forEach((p) => (p.hidden = !ouvertes.has(p.dataset.cat)));
      zone.querySelectorAll(".cat-tuile").forEach((t) => t.setAttribute("aria-pressed", t.dataset.cat === "*" ? ouvertes.size === cats.length : ouvertes.has(t.dataset.cat)));
      document.getElementById("etape2").hidden = !ouvertes.size;
    };
    const basculer = (c, forcer) => {
      if (c === "*") { const tout = ouvertes.size === cats.length; cats.forEach((x) => (tout ? ouvertes.delete(slug(x)) : ouvertes.add(slug(x)))); }
      else if (forcer || !ouvertes.has(c)) ouvertes.add(c); else ouvertes.delete(c);
      afficherCats();
    };
    zone.addEventListener("click", (e) => {
      const t = e.target.closest(".cat-tuile");
      if (!t) return;
      const nouveau = t.dataset.cat !== "*" && !ouvertes.has(t.dataset.cat);
      basculer(t.dataset.cat);
      if (nouveau) zone.querySelector(`.panneau-cat[data-cat="${t.dataset.cat}"]`).scrollIntoView({ behavior: "smooth", block: "start" });
    });
    const depuisLien = () => {
      const m = location.hash.match(/^#devis-(.+)$/);
      if (m) { basculer(m[1] === "complet" ? "*" : m[1], true); }
      if (location.hash.startsWith("#devis")) setTimeout(() => document.getElementById("devis").scrollIntoView(), 100);
    };
    addEventListener("hashchange", depuisLien);
    const maj = () => {
      const choisis = services.map((s, i) => ({ s, coche: zone.querySelector(`[data-i="${i}"]`).checked, q: Math.max(1, parseInt(zone.querySelector(`[data-q="${i}"]`).value) || 1) })).filter((x) => x.coche);
      const total = choisis.reduce((a, x) => a + x.s.prix * x.q, 0);
      const parCat = choisis.reduce((o, x) => ((o[x.s.categorie] ||= []).push(x), o), {});
      document.getElementById("detail").innerHTML = choisis.length ? Object.entries(parCat).map(([c, l]) => `<div class="recap-cat">${esc(c)}</div>` + l.map((x) => `<div class="recap-ligne"><span>${esc(x.s.service)} × ${x.q}</span><strong>${fcfa(x.s.prix * x.q)}</strong></div>`).join("")).join("") : `<p class="meta">Choisis une catégorie, puis coche les services qui t'intéressent.</p>`;
      zone.querySelectorAll(".cat-tuile[data-cat]").forEach((t) => { const n = choisis.filter((x) => slug(x.s.categorie) === t.dataset.cat).length; const b = t.querySelector(".badge"); if (b) { b.hidden = !n; b.textContent = n; } });
      document.getElementById("total").textContent = fcfa(total);
      document.getElementById("total-mobile").textContent = fcfa(total);
      const msg = "Bonjour LK PRODUCTION, voici mon devis composé sur votre site :\n" + Object.entries(parCat).map(([c, l]) => `\n*${c}*\n` + l.map((x) => `• ${x.s.service} × ${x.q} ${x.s.unite}${x.q > 1 ? "s" : ""} = ${x.s.a_partir_de ? "à partir de " : ""}${fcfa(x.s.prix * x.q)}${x.s.pourcentage ? ` (+ ${x.s.pourcentage} % des revenus)` : ""}${x.s.note ? ` (${x.s.note})` : ""}`).join("\n")).join("\n") + `\n\nTotal : ${fcfa(total)}\nEst-il possible d'avoir une réduction ?`;
      const btn = document.getElementById("envoyer");
      btn.href = lienWA(msg);
      btn.toggleAttribute("aria-disabled", !choisis.length);
      btn.style.pointerEvents = choisis.length ? "" : "none";
      btn.style.opacity = choisis.length ? "" : ".45";
    };
    zone.addEventListener("click", (e) => {
      const i = e.target.dataset.plus ?? e.target.dataset.moins;
      if (i === undefined) return;
      e.preventDefault();
      const champ = zone.querySelector(`[data-q="${i}"]`);
      champ.value = Math.max(1, (parseInt(champ.value) || 1) + (e.target.dataset.plus !== undefined ? 1 : -1));
      zone.querySelector(`[data-i="${i}"]`).checked = true;
      maj();
    });
    zone.addEventListener("input", (e) => { if (e.target.dataset.q !== undefined) zone.querySelector(`[data-i="${e.target.dataset.q}"]`).checked = true; maj(); });
    maj();
    depuisLien();
  },

  async artistes() {
    const [artistes = [], prods = [], stats = {}] = await Promise.all([charger("artistes"), charger("productions"), charger("stats")]);
    document.getElementById("liste").innerHTML = artistes.map((a) => {
      const label = prods.filter((p) => (p.artistes || []).includes(a.id) || String(p.artiste).toLowerCase() === String(a.nom).toLowerCase());
      const vus = new Set(label.map((p) => p.youtube));
      const sorties = trierParDate([...label, ...(a.sorties || []).filter((p) => !vus.has(p.youtube))]);
      const lienSortie = (p) => `<li><a href="${esc(p.youtube || p.spotify || "productions.html")}" target="_blank" rel="noopener">${esc(p.titre)}</a> <span class="meta">· ${dateFr(p.date)}${p.projet ? ` · projet ${esc(p.projet)}` : ""}</span>${engagement(p)}</li>`;
      const liens = { YouTube: a.youtube, TikTok: a.tiktok, Instagram: a.instagram, Facebook: a.facebook, Spotify: a.spotify };
      return `<article class="carte">${a.photo ? `<img class="artiste-photo" src="${esc(a.photo)}" alt="${esc(a.nom)}">` : `<div class="vide" style="aspect-ratio:1">Photo à venir</div>`}
        <h3>${esc(a.nom)}</h3>${a.statut ? `<span class="etiquette" style="align-self:flex-start">${esc(a.statut)}</span>` : ""}<p style="margin:0">${esc(a.bio)}</p><div class="reseaux">${liensReseaux(liens, (stats.artistes || {})[a.id])}</div>
        ${(a.projets || []).map((pr) => `<a class="projet" href="${esc(pr.lien)}" target="_blank" rel="noopener"><span class="projet-type">${esc(pr.type || "Projet")} · ${esc(pr.annee || "")}</span><strong>${esc(pr.titre)}</strong><span class="meta">${esc(pr.titres)} titres · Écouter le projet →</span></a>`).join("")}
        ${sorties.length ? `<div><strong>Ses sorties (${sorties.length})</strong><ul class="sorties">${sorties.slice(0, 5).map(lienSortie).join("")}</ul>${sorties.length > 5 ? `<details class="plus-sorties"><summary>Voir toutes ses sorties</summary><ul class="sorties">${sorties.slice(5).map(lienSortie).join("")}</ul></details>` : ""}</div>` : ""}
        <a class="voir" href="statistiques.html#a-${esc(a.id)}">Voir ses chiffres →</a></article>`;
    }).join("") || "<p>Fiches artistes bientôt en ligne.</p>";
  },

  async statistiques() {
    const [s = {}, artistes = [], prods = []] = await Promise.all([charger("stats"), charger("artistes"), charger("productions")]);
    const zone = document.getElementById("stats");
    const details = (d, reseaux) => `
        <h3>YouTube</h3><div class="chiffres">${chiffre(d?.youtube?.abonnes, "abonnés", d?.youtube?.maj)}${chiffre(d?.youtube?.vues, "vues totales", d?.youtube?.maj)}${chiffre(d?.youtube?.videos, "vidéos", d?.youtube?.maj)}</div>
        <h3 style="margin-top:1.4rem">TikTok</h3><div class="chiffres">${chiffre(d?.tiktok?.abonnes, "abonnés", d?.tiktok?.maj)}${chiffre(d?.tiktok?.jaime, "mentions J'aime", d?.tiktok?.maj)}${chiffre(d?.tiktok?.videos, "vidéos", d?.tiktok?.videos_maj || d?.tiktok?.maj)}</div>
        <h3 style="margin-top:1.4rem">Facebook</h3><div class="chiffres">${chiffre(d?.facebook?.abonnes, "abonnés de la page", d?.facebook?.maj)}</div>
        <div class="reseaux" style="margin-top:1.4rem">${liensReseaux(reseaux)}</div>`;
    const onglets = (actif) => `<nav class="onglets">${[["lk-production", "LK PRODUCTION"], ["lk-beatz", "LK Beatz"], ["artistes", "Artistes du label"]].map(([h, t]) => `<a href="#${h}" ${actif === h ? 'aria-current="page"' : ""}>${t}</a>`).join("")}</nav>`;
    const photo = (a) => a.photo ? `<img class="artiste-photo" src="${esc(a.photo)}" alt="${esc(a.nom)}">` : `<div class="vide" style="aspect-ratio:1">${esc(a.nom.slice(0, 1))}</div>`;
    const vue = () => {
      const h = location.hash.slice(1) || "lk-production";
      const choisi = artistes.find((a) => h === "a-" + a.id);
      if (h === "lk-production") zone.innerHTML = onglets(h) + `<h2>Chiffres de LK PRODUCTION</h2>` + details(s.lk_production, SITE.reseaux.lk_production);
      else if (h === "lk-beatz") zone.innerHTML = onglets(h) + `<h2>Chiffres de LK Beatz</h2>` + details(s.lk_beatz, SITE.reseaux.lk_beatz);
      else if (choisi) zone.innerHTML = onglets("artistes") + `<a href="#artistes" class="retour">← Tous les artistes</a>
          <div class="entete-artiste">${photo(choisi)}<div><h2 style="margin:0">${esc(choisi.nom)}</h2><p class="meta" style="margin:.3rem 0 0">${esc(choisi.bio)}</p></div></div>` +
          (() => { const l = prods.filter((p) => (p.artistes || []).includes(choisi.id)); const vues = l.reduce((t, p) => t + (Number(p.vues) || 0), 0);
            return l.length ? `<h3>Sur la chaîne LK PRODUCTION</h3><div class="chiffres">${chiffre(l.length, "sortie" + (l.length > 1 ? "s" : ""))}${chiffre(vues, "vues cumulées")}</div>
              <ul class="sorties" style="margin:.8rem 0 1.6rem">${trierParDate(l).map((p) => `<li><a href="${esc(p.youtube)}" target="_blank" rel="noopener">${esc(p.titre)}</a> <span class="meta">· ${dateFr(p.date)}</span>${engagement(p)}</li>`).join("")}</ul>` : ""; })() +
          details((s.artistes || {})[choisi.id], { YouTube: choisi.youtube, TikTok: choisi.tiktok, Facebook: choisi.facebook, Instagram: choisi.instagram, Spotify: choisi.spotify });
      else zone.innerHTML = onglets("artistes") + `<h2>Chiffres des artistes</h2><p class="sous-titre">Choisis un artiste pour voir ses statistiques.</p>
          <div class="grille">${artistes.map((a) => `<a class="carte lien-carte" href="#a-${esc(a.id)}">${photo(a)}<h3 style="margin:0">${esc(a.nom)}</h3><span class="voir">Voir ses chiffres →</span></a>`).join("") || "<p>Aucun artiste pour l'instant.</p>"}</div>`;
      window.scrollTo(0, 0);
    };
    addEventListener("hashchange", vue);
    vue();
  },

  async contact() {
    document.getElementById("wa").href = lienWA("Bonjour LK PRODUCTION, je vous contacte depuis votre site.");
    document.getElementById("numero").textContent = "+" + SITE.whatsapp.replace(/^(\d{3})(\d{2})(\d{2})(\d{2})(\d{2})$/, "$1 $2 $3 $4 $5");
    const m = document.getElementById("email"); m.href = "mailto:" + SITE.email; m.textContent = SITE.email;
    document.getElementById("res-prod").innerHTML = liensReseaux(SITE.reseaux.lk_production);
    document.getElementById("res-beatz").innerHTML = liensReseaux(SITE.reseaux.lk_beatz);
  },
};

(async () => {
  SITE = await charger("site");
  entete();
  const page = document.body.dataset.page;
  const rb = document.getElementById("res-beatz");
  if (rb && page !== "contact") rb.innerHTML = liensReseaux(SITE.reseaux.lk_beatz);
  if (RENDUS[page]) await RENDUS[page]();
  apparitions();
  addEventListener("hashchange", () => setTimeout(apparitions, 50));
})();

/* Affiches : s'ouvrent en grand sur la page (toucher pour zoomer, ✕ ou Échap pour fermer) */
document.addEventListener("click", (e) => {
  const a = e.target.closest(".affiches a");
  if (!a) return;
  e.preventDefault();
  const v = document.createElement("div");
  v.className = "visionneuse";
  v.innerHTML = `<button type="button" class="visionneuse-fermer" aria-label="Fermer">✕</button><img src="${a.getAttribute("href")}" alt="${a.querySelector("img").alt}"><p class="visionneuse-aide">Touche l'image pour zoomer</p>`;
  const fermer = () => { v.remove(); document.body.style.overflow = ""; removeEventListener("keydown", echap); };
  const echap = (k) => { if (k.key === "Escape") fermer(); };
  v.addEventListener("click", (k) => {
    if (k.target.tagName === "IMG") v.classList.toggle("zoom");
    else fermer();
  });
  addEventListener("keydown", echap);
  document.body.style.overflow = "hidden";
  document.body.appendChild(v);
});
document.addEventListener("click", (e) => {
  const f = e.target.closest(".yt-facade");
  if (f) f.outerHTML = `<iframe class="media" referrerpolicy="strict-origin-when-cross-origin" src="https://www.youtube-nocookie.com/embed/${f.dataset.yt}?autoplay=1" title="Extrait" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
});

/* Fait apparaître doucement les blocs quand on fait défiler la page */
function apparitions() {
  if (!("IntersectionObserver" in window)) return;
  const obs = new IntersectionObserver((entrees) => entrees.forEach((e) => {
    if (e.isIntersecting) {
      const el = e.target; el.classList.add("visible"); obs.unobserve(el);
      setTimeout(() => { el.classList.remove("apparait", "visible"); el.style.transitionDelay = ""; el.dataset.vu = "1"; }, 1000);
    }
  }), { threshold: 0.12 });
  document.querySelectorAll(".carte:not([data-vu]):not(.apparait), .chiffre:not([data-vu]):not(.apparait), section h2:not([data-vu]):not(.apparait)").forEach((el, i) => {
    el.classList.add("apparait");
    el.style.transitionDelay = (i % 4) * 70 + "ms";
    obs.observe(el);
  });
}
