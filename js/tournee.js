/* =========================================================
   2 · TOURNÉE
   ========================================================= */
let modeTournee = 'liste', carteL = null, OBJ = null;
function blocObjections(liste) {
  if (!Array.isArray(liste) || !liste.length) return '';
  return `<div class="bloc"><h3><span class="ico">forum</span>Objections probables</h3>
    ${liste.map((o) => `<details class="obj"><summary>« ${esc(o.objection)} »</summary><div class="rep">
      <div>💬 ${esc(o.reponse)}</div>${o.preuve ? `<div>📎 ${esc(o.preuve)}</div>` : ''}${o.question_relance ? `<div>❓ ${esc(o.question_relance)}</div>` : ''}
    </div></details>`).join('')}</div>`;
}
function rendreEtape(e, modifiable) {
  const p = e.prospect, st = e.statut;
  const cls = st === 'Visité' ? 'visite' : st === 'En cours' ? 'encours' : st === 'Reporté' ? 'reporte' : '';
  const past = st === 'Visité' ? '<span class="pastille p-ok">Visité</span>' : st === 'En cours' ? '<span class="pastille p-fort">En cours</span>'
    : st === 'Reporté' ? '<span class="pastille p-retard">Reporté</span>' : '<span class="pastille p-neutre">À visiter</span>';
  let html = `<div class="etape ${cls}" id="etape-${e.id}"><div class="haut">
      <div class="num">${st === 'Visité' ? '<span class="ico" style="font-size:18px">check</span>' : e.ordre}</div>
      <div class="corps"><div class="meta">${heure(e.heure_prevue)} ${past}</div>
        <a class="nom" href="#/prospect/${p.id}">${esc(p.nom)}</a>
        <div class="ville">${esc([p.categorie, p.ville].filter(Boolean).join(' · '))}${st === 'Reporté' && e.motif_report ? ' · ' + esc(e.motif_report) : ''}</div></div>
      ${p.score != null ? `<div class="score">${p.score}</div>` : ''}</div>`;
  if (st === 'En cours') {
    html += (e.brief_ia ? `<div class="bloc"><h3><span class="ico">auto_awesome</span>Brief de l'assistant</h3><p>${esc(e.brief_ia)}</p></div>` : '')
      + blocObjections(e.objections_probables)
      + `<div class="actions3">
          <a class="btn btn-sec" href="${lienItineraire(p)}" target="_blank" rel="noopener"><span class="ico">directions</span>Itinéraire</a>
          <button class="btn btn-sec" data-email="${p.id}"><span class="ico">mail</span>Email</button>
          <button class="btn btn-sec" data-reporter="${e.id}"><span class="ico">schedule</span>Reporter</button>
          <button class="btn btn-principal" data-visite="${e.id}"><span class="ico">task_alt</span>Enregistrer la visite</button></div>`;
  } else if (modifiable && (st === 'À visiter' || st === 'Reporté')) {
    html += `<div class="lien-demarrer"><a class="btn btn-sec" href="${lienItineraire(p)}" target="_blank" rel="noopener"><span class="ico">directions</span>Itinéraire</a>
      <button class="btn btn-sec" data-demarrer="${e.id}"><span class="ico">play_arrow</span>${st === 'Reporté' ? 'Reprendre' : 'Démarrer la visite'}</button></div>`;
  } else if (st === 'À visiter' && e.brief_ia) {
    html += `<details style="margin-top:8px"><summary class="note" style="cursor:pointer">Brief de l'assistant</summary><div class="bloc"><p>${esc(e.brief_ia)}</p></div></details>`;
  }
  return html + '</div>';
}
async function vueTournee(main) {
  const T = await tournee(true);
  const date = (T?.date ? new Date(T.date + 'T12:00:00') : new Date()).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const entete = `<div class="entete"><div><h1>Ma tournée</h1><p>${esc(date)}${T?.statut ? ' · ' + esc(T.statut) : ''}</p></div><a class="btn btn-sec" href="#/objections"><span class="ico">forum</span>Assistant objections</a></div>`;
  const choix = `<div class="rangee"><button class="btn btn-principal" data-generer="1"><span class="ico">auto_awesome</span>Générer ma tournée</button><a class="btn btn-sec" href="#/prospects?composer=1"><span class="ico">edit_location_alt</span>La composer moi-même</a></div>`;
  if (!T || !T.id) { main.innerHTML = entete + `<div class="vide"><span class="ico">route</span>Pas encore de tournée aujourd'hui. L'assistant la propose chaque matin ; tu peux aussi la générer selon ta charge de travail, ou choisir toi-même tes commerces.</div>` + choix; return; }
  if (T.statut === 'Annulée') { main.innerHTML = entete + `<div class="vide"><span class="ico">event_busy</span>Tu as écarté la tournée proposée. Pas de visite prévue aujourd'hui.</div>` + choix; return; }
  const n = T.nb_etapes || 0, ok = T.nb_visitees || 0, pct = n ? Math.round(ok / n * 100) : 0;
  const infos = [`<b>${ok} / ${n}</b> commerces visités`];
  if (T.distance_km != null) infos.push(`${String(T.distance_km).replace('.', ',')} km`);
  if (T.fin_estimee) infos.push(`fin estimée ${heure(T.fin_estimee)}`);
  const modifiable = ['Validée', 'En cours'].includes(T.statut);
  let html = entete + `<div class="carte"><div class="prog-ligne">${infos.join('<span>·</span>')}</div><div class="barre-prog"><span style="width:${pct}%"></span></div></div>`;
  if (T.statut === 'Proposée') html += `<div class="carte sombre"><h2><span class="ico">auto_awesome</span>${esc(ORIGINES[T.origine] || 'Tournée proposée')}</h2>
      ${T.brief_ia ? `<p style="margin:0 0 8px;white-space:pre-line">${esc(T.brief_ia)}</p>` : '<p class="note" style="margin:0 0 8px">L\'assistant rédige les briefs…</p>'}
      <p class="note">${n} commerce(s)${T.duree_estimee_min ? ' · environ ' + Math.round(T.duree_estimee_min / 6) / 10 + ' h' : ''}. Vérifie l'ordre ci-dessous : valide, demande une autre tournée, ou compose la tienne.</p>
      <div class="rangee"><button class="btn btn-clair" data-valider="${T.id}"><span class="ico">check</span>Valider ma tournée</button>
        <button class="btn btn-sec-sombre" data-generer="autre"><span class="ico">autorenew</span>Une autre tournée</button>
        <a class="btn btn-sec-sombre" href="#/prospects?composer=1"><span class="ico">edit_location_alt</span>La composer moi-même</a>
        <button class="btn btn-sec-sombre" data-annuler="${T.id}"><span class="ico">close</span>Pas de tournée</button></div></div>`;
  else if (T.brief_ia) html += `<div class="bloc" style="margin:0 0 12px"><h3><span class="ico">auto_awesome</span>Brief du jour</h3><p>${esc(T.brief_ia)}</p></div>`;
  html += `<div class="bascule"><button data-mode="liste" class="${modeTournee === 'liste' ? 'actif' : ''}"><span class="ico">list</span>Liste</button><button data-mode="carte" class="${modeTournee === 'carte' ? 'actif' : ''}"><span class="ico">map</span>Carte</button></div>`;
  html += modeTournee === 'liste' ? (T.etapes || []).map((e) => rendreEtape(e, modifiable)).join('') : '<div id="carte"></div>';
  html += `<p class="note">Aucun montant n'est affiché : le chiffrage reste au service études.</p>`;
  main.innerHTML = html;
  if (modeTournee === 'carte') dessinerCarte(T);
}
async function dessinerCarte(T) {
  if (!window.L) {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css'; document.head.appendChild(css);
    await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js'; s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
  }
  const pts = (T.etapes || []).filter((e) => e.prospect.latitude && e.prospect.longitude);
  if (carteL) { carteL.remove(); carteL = null; }
  carteL = L.map('carte');
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© contributeurs OpenStreetMap' }).addTo(carteL);
  if (!pts.length) { carteL.setView([43.6, 3.88], 9); toast("Aucune étape n'a de coordonnées GPS."); return; }
  const ll = pts.map((e) => [e.prospect.latitude, e.prospect.longitude]);
  pts.forEach((e) => {
    const c = e.statut === 'Visité' ? 'visite' : e.statut === 'Reporté' ? 'reporte' : '';
    L.marker([e.prospect.latitude, e.prospect.longitude], { icon: L.divIcon({ className: '', html: `<div class="pin ${c}">${e.ordre}</div>`, iconSize: [28, 28], iconAnchor: [14, 14] }) })
      .addTo(carteL).bindPopup(`<b>${esc(e.prospect.nom)}</b><br>${esc(e.prospect.ville || '')} · ${esc(e.statut)}<br><a href="${lienItineraire(e.prospect)}" target="_blank" rel="noopener">Itinéraire</a>`);
  });
  L.polyline(ll, { color: '#1e2a38', weight: 3, opacity: .5, dashArray: '6 6' }).addTo(carteL);
  carteL.fitBounds(ll, { padding: [30, 30] });
}

/* Position du commercial (pour « autour de moi » et le point de départ de la tournée) */
async function maPosition() {
  try { const c = JSON.parse(sessionStorage.getItem('position') || 'null'); if (c && Date.now() - c.t < 15 * 60e3) return c; } catch {}
  if (!navigator.geolocation) throw new Error("La localisation n'est pas disponible sur cet appareil.");
  const p = await new Promise((ok, ko) => navigator.geolocation.getCurrentPosition(ok, () => ko(new Error('Localisation refusée : autorise-la dans les réglages du navigateur.')), { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 }));
  const c = { lat: p.coords.latitude, lng: p.coords.longitude, t: Date.now() };
  try { sessionStorage.setItem('position', JSON.stringify(c)); } catch {}
  return c;
}
const distanceKm = (a, b) => { const R = 6371, r = Math.PI / 180, dLa = (b.lat - a.lat) * r, dLo = (b.lng - a.lng) * r;
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };

/* Génère (ou regénère) la tournée du jour, puis fait rédiger les briefs par l'IA */
async function genererTournee(options, bouton) {
  if (bouton) bouton.disabled = true;
  try {
    const r = await rpc('front_generer_tournee', { p_options: options });
    fetch(N8N.tourneeBriefs, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tournee_id: r.tournee_id }), keepalive: true }).catch(() => {});
    D.tournee = undefined; selection.clear();
    toast(`Tournée de ${r.nb} commerce(s) prête. L'assistant rédige les briefs…`);
    if (location.hash !== '#/tournee') location.hash = '#/tournee'; else router();
    attendreBriefs(r.tournee_id);
  } catch (err) { if (bouton) bouton.disabled = false; toast(err.message, true); throw err; }
}
function attendreBriefs(id, essai = 0) {
  if (essai > 12) return;
  setTimeout(async () => {
    const T = await tournee(true);
    if (!T || T.id !== id) return;
    if (T.brief_ia) { if (/^#\/(tournee)?$/.test(location.hash || '#/')) router(); toast('Briefs de l\'assistant prêts.'); }
    else attendreBriefs(id, essai + 1);
  }, 3500);
}

async function feuilleGenerer(autre) {
  const ps = await prospects();
  const metiers = [...new Set(ps.map((p) => p.categorie).filter(Boolean))].sort();
  const T = await tournee();
  let nb = 5;
  const v = feuille(`<h2>${autre ? 'Une autre tournée' : 'Générer ma tournée'}</h2><p class="note">L'assistant compose la tournée selon ta charge de travail et tes priorités. Tes RDV du jour sont toujours gardés.</p>
    <div class="champ"><label>Charge de travail : nombre de visites</label><div class="stepper"><button type="button" data-pas="-1">−</button><output id="g-nb">${nb}</output><button type="button" data-pas="1">+</button></div></div>
    <div class="deux"><div class="champ"><label for="g-debut">Départ</label><input type="time" id="g-debut" value="09:00" /></div>
      <div class="champ"><label for="g-fin">Je finis avant (facultatif)</label><input type="time" id="g-fin" /></div></div>
    <div class="champ"><label>Priorité</label><div class="puces" id="g-prio">
      <button type="button" data-v="equilibre" class="actif">Équilibrée</button><button type="button" data-v="score">Meilleurs scores</button>
      <button type="button" data-v="proximite">Autour de moi</button><button type="button" data-v="relances">Relances d'abord</button></div></div>
    <div class="deux"><div class="champ"><label for="g-metier">Métier</label><select id="g-metier"><option value="">Tous les métiers</option>${metiers.map((m) => `<option>${esc(m)}</option>`).join('')}</select></div>
      <div class="champ"><label for="g-rayon">Rayon autour de moi</label><select id="g-rayon"><option value="">Pas de limite</option><option value="5">5 km</option><option value="10">10 km</option><option value="20">20 km</option><option value="40">40 km</option></select></div></div>
    ${T?.statut === 'Proposée' ? '<div class="champ"><label class="coche"><input type="checkbox" id="g-autre" ' + (autre ? 'checked' : '') + ' /> Proposer d\'autres commerces que la tournée actuelle</label></div>' : ''}
    <p class="note">« Autour de moi » et le rayon utilisent ta position, qui sert aussi de point de départ.</p>
    <div class="boutons-feuille"><button class="btn btn-sec" data-fermer>Annuler</button><button class="btn btn-principal" id="g-ok"><span class="ico">auto_awesome</span>Générer</button></div>`,
  async (ev, v) => {
    const pas = ev.target.closest('[data-pas]');
    if (pas) { nb = Math.min(10, Math.max(1, nb + Number(pas.dataset.pas))); v.querySelector('#g-nb').textContent = nb; return; }
    const ok = ev.target.closest('#g-ok'); if (!ok) return;
    const prio = valPuce(v, 'g-prio') || 'equilibre', rayon = v.querySelector('#g-rayon').value;
    const o = { max_etapes: nb, debut: v.querySelector('#g-debut').value || null, fin: v.querySelector('#g-fin').value || null, priorite: prio, metier: v.querySelector('#g-metier').value || null };
    if (v.querySelector('#g-autre')?.checked) o.autre = true;
    if (prio === 'proximite' || rayon) {
      ok.disabled = true; ok.textContent = 'Localisation…';
      try { const pos = await maPosition(); o.depart_lat = pos.lat; o.depart_lng = pos.lng; if (rayon) o.rayon_km = Number(rayon); }
      catch (err) { ok.disabled = false; ok.innerHTML = '<span class="ico">auto_awesome</span>Générer'; return toast(err.message, true); }
    }
    ok.disabled = true; ok.textContent = 'Génération…';
    try { await genererTournee(o); v.remove(); } catch { ok.disabled = false; ok.innerHTML = '<span class="ico">auto_awesome</span>Générer'; }
  });
}

async function objections() {
  if (OBJ) return OBJ;
  try { OBJ = await rpc('front_lister_objections', { p_metier: null }); } catch { OBJ = []; }
  return (OBJ = Array.isArray(OBJ) ? OBJ : []);
}
let chatR20 = [];
async function vueObjections(main) {
  const objs = await objections();
  const rendre = (filtre) => objs.filter((o) => !filtre || (o.objection + ' ' + o.reponse).toLowerCase().includes(filtre))
    .map((o) => `<details class="obj"><summary>« ${esc(o.objection)} »</summary><div class="rep"><div>💬 ${esc(o.reponse)}</div>${o.preuve ? `<div>📎 ${esc(o.preuve)}</div>` : ''}${o.question_relance ? `<div>❓ ${esc(o.question_relance)}</div>` : ''}</div></details>`).join('')
    || '<div class="vide"><span class="ico">search_off</span>Aucune objection ne correspond.</div>';
  main.innerHTML = `<a class="fil" href="#/tournee"><span class="ico">arrow_back</span>Ma tournée</a>
    <div class="entete"><div><h1>Assistant objections</h1><p>Les réponses validées par Marc, et l'assistant pour les cas imprévus.</p></div></div>
    <div class="grille-2"><div>
      <div class="carte"><h2><span class="ico">menu_book</span>Base d'objections · ${objs.length}</h2>
        <div class="recherche"><span class="ico">search</span><input id="filtre-obj" placeholder="Chercher : four, temps, contrat…" /></div><div id="liste-obj">${rendre('')}</div></div>
    </div><div>
      <div class="carte"><h2><span class="ico">smart_toy</span>Demander à l'assistant</h2>
        <div class="chat" id="chat">${chatR20.map((m) => `<div class="m ${m.qui}">${esc(m.texte)}</div>`).join('') || '<p class="note" style="margin:0">Écris ce que le commerçant vient de dire. L\'assistant répond à partir de la base d\'objections.</p>'}</div>
        <form class="saisie" id="form-chat"><input id="q-chat" placeholder="« J'ai déjà un contrat… »" autocomplete="off" /><button class="btn btn-principal" type="submit"><span class="ico">send</span></button></form></div>
      <div class="carte"><h2><span class="ico">flag</span>Nouvelle objection</h2><p class="note" style="margin:0 0 8px">Une objection absente de la base ? Signale-la à Marc.</p>
        <form class="saisie" id="form-signal"><input id="q-signal" placeholder="Ce que le gérant a dit" /><button class="btn btn-sec" type="submit">Signaler</button></form></div>
    </div></div>`;
  $('filtre-obj').addEventListener('input', (e) => { $('liste-obj').innerHTML = rendre(e.target.value.trim().toLowerCase()); });
  $('form-chat').addEventListener('submit', async (e) => {
    e.preventDefault(); const q = $('q-chat').value.trim(); if (!q) return;
    chatR20.push({ qui: 'moi', texte: q }); $('q-chat').value = '';
    const chat = $('chat'); chat.innerHTML = chatR20.map((m) => `<div class="m ${m.qui}">${esc(m.texte)}</div>`).join('') + '<div class="m ia">…</div>'; chat.scrollTop = chat.scrollHeight;
    try {
      let sid = sessionStorage.getItem('r20-session'); if (!sid) { sid = crypto.randomUUID(); sessionStorage.setItem('r20-session', sid); }
      const r = await fetch(N8N.r20, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'sendMessage', sessionId: sid, chatInput: q, metadata: { commercial: `${D.moi.prenom} ${D.moi.nom || ''}`.trim(), source: 'app-web-v3' } }) });
      const j = await r.json().catch(() => ({})); const out = Array.isArray(j) ? (j[0]?.output ?? j[0]?.text) : (j.output ?? j.text);
      chatR20.push({ qui: 'ia', texte: out ? String(out) : "L'assistant n'a pas répondu. Consulte la base à gauche." });
    } catch { chatR20.push({ qui: 'ia', texte: "Assistant injoignable pour l'instant. Consulte la base d'objections." }); }
    chat.innerHTML = chatR20.map((m) => `<div class="m ${m.qui}">${esc(m.texte)}</div>`).join(''); chat.scrollTop = chat.scrollHeight;
  });
  $('form-signal').addEventListener('submit', async (e) => {
    e.preventDefault(); const q = $('q-signal').value.trim(); if (!q) return;
    try { await rpc('front_signaler_objection', { p_objection: q, p_contexte: "Signalée depuis l'app (V3)", p_metier: null }); $('q-signal').value = ''; toast('Objection transmise à Marc.'); }
    catch (err) { toast(err.message, true); }
  });
}
