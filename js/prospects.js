/* =========================================================
   3 · PROSPECTS
   ========================================================= */
let ongletP = 'portefeuille', filtreP = 'Tous', rechercheP = '', metierP = '', scoreP = 0, rayonP = '', triP = 'score', posP = null;
const selection = new Set();
const FILTRES = { 'Tous': () => true, 'À contacter': (p) => p.statut === 'À contacter', 'RDV': (p) => p.statut === 'RDV Obtenu', 'Visités': (p) => p.statut === 'Visité', 'Relance due': (p) => p.date_relance && p.date_relance <= AUJ() && !FINAUX.includes(p.statut), 'Refus': (p) => FINAUX.includes(p.statut) };
const kmDe = (p) => posP && p.latitude && p.longitude ? distanceKm(posP, { lat: p.latitude, lng: p.longitude }) : null;
function carteProspect(p, composer) {
  const km = kmDe(p);
  const corps = `<div class="score ${p.score == null || p.score < 30 ? 'bas' : ''}">${p.score ?? '—'}</div>
    <div class="corps"><div class="t">${esc(p.nom)}</div><div class="d">${km != null ? `<span class="km">${km < 10 ? km.toFixed(1).replace('.', ',') : Math.round(km)} km</span> · ` : ''}${esc([p.categorie, p.ville].filter(Boolean).join(' · '))}${p.prochaine_action && !composer ? ' · ' + esc(p.prochaine_action) : ''}</div></div>
    ${statutPastille(p.statut)}`;
  if (!composer) return `<a class="ligne" href="#/prospect/${p.id}">${corps}</a>`;
  const off = FINAUX.includes(p.statut);
  return `<label class="ligne" style="cursor:${off ? 'default' : 'pointer'};${off ? 'opacity:.5' : ''}"><input type="checkbox" class="choix" data-choix="${p.id}" ${selection.has(p.id) ? 'checked' : ''} ${off ? 'disabled' : ''} />${corps}</label>`;
}
async function vueProspects(main) {
  const choisirEmail = /email=1/.test(location.hash);
  const composer = /composer=1/.test(location.hash);
  const bascule = composer ? '' : `<div class="bascule pleine">${[['portefeuille', 'Mon portefeuille'], ['reserve', 'Réserve commune'], ['equipe', "Chez l'équipe"]].map(([k, l]) => `<button data-onglet="${k}" class="${ongletP === k ? 'actif' : ''}">${l}</button>`).join('')}</div>`;
  const entete = `<div class="entete"><div><h1>${composer ? 'Composer ma tournée' : 'Prospects'}</h1><p>${composer ? 'Coche les commerces à visiter : l\'app calcule l\'ordre de passage et les horaires.' : choisirEmail ? 'Choisis le commerce à qui écrire.' : 'Cherche par métier, distance, score ou statut.'}</p></div>
    <div class="rangee" style="margin:0">${composer ? '<a class="btn btn-sec" href="#/prospects"><span class="ico">close</span>Annuler</a>' : '<a class="btn btn-sec" href="#/prospects?composer=1"><span class="ico">edit_location_alt</span>Composer ma tournée</a><a class="btn btn-principal" href="#/nouveau"><span class="ico">add_business</span>Ajouter un commerce</a>'}</div></div>`;
  if (!composer && ongletP === 'reserve') {
    const r = await rpc('front_reserve');
    main.innerHTML = entete + bascule + `<div class="carte"><h2><span class="ico">inventory_2</span>Réserve commune · ${r.length}</h2><p class="note" style="margin:-6px 0 10px">Commerces sans commercial attitré. Prends ceux de ta zone.</p>
      ${r.map((p) => `<div class="ligne"><div class="score ${p.score == null || p.score < 30 ? 'bas' : ''}">${p.score ?? '—'}</div><div class="corps"><div class="t">${esc(p.nom)}</div><div class="d">${esc([p.categorie, p.ville, p.zone].filter(Boolean).join(' · '))}${p.demande_entrante === 'Oui' ? ' · demande entrante' : ''}</div></div><button class="btn btn-sec btn-petit" data-prendre="${p.id}"><span class="ico">add</span>Prendre</button></div>`).join('') || '<div class="vide"><span class="ico">inventory_2</span>La réserve est vide.</div>'}</div>`;
    return;
  }
  if (!composer && ongletP === 'equipe') {
    const r = await rpc('front_equipe');
    main.innerHTML = entete + bascule + `<div class="carte"><h2><span class="ico">groups</span>Chez l'équipe · ${r.length}</h2><p class="note" style="margin:-6px 0 10px">Un commerce dort chez un collègue ? Demande à le reprendre : Marc valide.</p>
      ${r.map((p) => `<div class="ligne"><div class="score ${p.score == null || p.score < 30 ? 'bas' : ''}">${p.score ?? '—'}</div><div class="corps"><div class="t">${esc(p.nom)}</div><div class="d">${esc([p.categorie, p.ville].filter(Boolean).join(' · '))} · ${esc(p.commercial || '')} · ${p.jours_sans_action ?? '?'} j sans action</div></div>
        ${p.ma_demande ? '<span class="pastille p-neutre">Demande envoyée</span>' : p.demande_en_cours ? '<span class="pastille p-neutre">Déjà demandé</span>' : `<button class="btn btn-sec btn-petit" data-reprise="${p.id}">Demander</button>`}</div>`).join('') || '<div class="vide"><span class="ico">groups</span>Rien à reprendre.</div>'}</div>`;
    return;
  }
  const ps = await prospects();
  if (composer && !selection.size) { const T = await tournee(); if (T?.statut === 'Proposée') (T.etapes || []).forEach((e) => selection.add(e.prospect.id)); }
  const metiers = [...new Set(ps.map((p) => p.categorie).filter(Boolean))].sort();
  const filtrer = () => {
    const q = rechercheP.toLowerCase();
    let l = ps.filter(FILTRES[filtreP])
      .filter((p) => !q || [p.nom, p.ville, p.categorie, p.gerant, p.code_postal, p.adresse].join(' ').toLowerCase().includes(q))
      .filter((p) => !metierP || p.categorie === metierP)
      .filter((p) => !scoreP || (p.score || 0) >= scoreP)
      .filter((p) => !rayonP || (kmDe(p) != null && kmDe(p) <= Number(rayonP)));
    const tri = { score: (a, b) => (b.score || 0) - (a.score || 0), distance: (a, b) => (kmDe(a) ?? 1e6) - (kmDe(b) ?? 1e6), relance: (a, b) => String(a.date_relance || '9999').localeCompare(String(b.date_relance || '9999')), nom: (a, b) => String(a.nom).localeCompare(String(b.nom), 'fr') };
    return l.sort(tri[triP] || tri.score);
  };
  const barre = () => composer ? `<div class="barre-compo"><span class="t"><b>${selection.size}</b> commerce(s) choisi(s)${selection.size ? ' · ordre et horaires calculés automatiquement' : ''}</span>
      <button class="btn btn-clair" id="compo-ok" ${selection.size ? '' : 'disabled'}><span class="ico">route</span>Créer ma tournée</button></div>` : '';
  const rendreListe = () => {
    const l = filtrer();
    $('liste-p').innerHTML = l.map((p) => carteProspect(p, composer)).join('') || '<div class="vide"><span class="ico">search_off</span>Aucun commerce ne correspond.</div>';
    $('nb-p').textContent = l.length;
    $('zone-compo').innerHTML = barre();
    $('gen-filtres').hidden = composer || !(metierP || rayonP);
  };
  main.innerHTML = entete + bascule + `
    <div class="recherche"><span class="ico">search</span><input id="q-p" placeholder="Nom, ville, code postal, gérant…" value="${esc(rechercheP)}" /></div>
    <div class="filtres">
      <select id="f-metier" aria-label="Métier"><option value="">Tous les métiers</option>${metiers.map((m) => `<option ${m === metierP ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select>
      <select id="f-rayon" aria-label="Distance"><option value="">Toute distance</option>${[2, 5, 10, 20, 40].map((k) => `<option value="${k}" ${String(k) === String(rayonP) ? 'selected' : ''}>À moins de ${k} km</option>`).join('')}</select>
      <select id="f-score" aria-label="Score"><option value="0">Tous les scores</option>${[30, 50, 70].map((k) => `<option value="${k}" ${k === scoreP ? 'selected' : ''}>Score ≥ ${k}</option>`).join('')}</select>
      <select id="f-tri" aria-label="Tri">${[['score', 'Trier par score'], ['distance', 'Trier par distance'], ['relance', 'Relance la plus ancienne'], ['nom', 'Trier par nom']].map(([k, l]) => `<option value="${k}" ${k === triP ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <button class="btn" id="f-pos" type="button"><span class="ico" style="font-size:18px">my_location</span> ${posP ? 'Position à jour' : 'Autour de moi'}</button>
    </div>
    <div class="puces defil" data-libre="1">${Object.keys(FILTRES).map((f) => `<button data-filtre="${esc(f)}" class="${f === filtreP ? 'actif' : ''}">${esc(f)}${f !== 'Tous' ? ' · ' + ps.filter(FILTRES[f]).length : ''}</button>`).join('')}</div>
    <div class="carte"><h2><span class="ico">storefront</span><span id="nb-p"></span> commerce(s)<button class="plus btn btn-sec btn-petit" id="gen-filtres" style="border:1px solid var(--ligne)" hidden><span class="ico">auto_awesome</span>Tournée avec ces filtres</button></h2><div id="liste-p"></div></div>
    <div id="zone-compo"></div>
    ${posP ? '' : '<p class="note">Distance : touche « Autour de moi » pour utiliser ta position.</p>'}`;
  rendreListe();
  const localiser = async () => { try { posP = await maPosition(); return true; } catch (err) { toast(err.message, true); return false; } };
  $('q-p').addEventListener('input', (e) => { rechercheP = e.target.value; rendreListe(); });
  $('f-metier').addEventListener('change', (e) => { metierP = e.target.value; rendreListe(); });
  $('f-score').addEventListener('change', (e) => { scoreP = Number(e.target.value); rendreListe(); });
  $('f-rayon').addEventListener('change', async (e) => { rayonP = e.target.value; if (rayonP && !posP && !(await localiser())) { rayonP = ''; e.target.value = ''; } router(); });
  $('f-tri').addEventListener('change', async (e) => { triP = e.target.value; if (triP === 'distance' && !posP && !(await localiser())) triP = 'score'; router(); });
  $('f-pos').addEventListener('click', async () => { if (await localiser()) { triP = 'distance'; router(); } });
  $('liste-p').addEventListener('change', (e) => { const c = e.target.closest('[data-choix]'); if (!c) return; const id = Number(c.dataset.choix); c.checked ? selection.add(id) : selection.delete(id); $('zone-compo').innerHTML = barre(); });
  main.onclick = async (e) => {
    if (e.target.closest('#compo-ok')) { const b = e.target.closest('#compo-ok'); const o = { prospects: [...selection] }; if (posP) { o.depart_lat = posP.lat; o.depart_lng = posP.lng; } try { await genererTournee(o, b); } catch {} }
    if (e.target.closest('#gen-filtres')) { const b = e.target.closest('#gen-filtres'); const o = { priorite: rayonP ? 'proximite' : 'score', metier: metierP || null }; if (rayonP && posP) { o.rayon_km = Number(rayonP); o.depart_lat = posP.lat; o.depart_lng = posP.lng; } try { await genererTournee(o, b); } catch {} }
  };
}

async function vueFiche(main, id) {
  const ps = await prospects();
  let p = ps.find((x) => String(x.id) === String(id));
  if (!p) { const { data } = await sb.from('v_prospects').select(COLS).eq('id', id).maybeSingle(); p = data; }
  if (!p) { main.innerHTML = '<a class="fil" href="#/prospects"><span class="ico">arrow_back</span>Prospects</a><div class="vide"><span class="ico">lock</span>Ce commerce n\'est pas dans ton portefeuille.</div>'; return; }
  const inter = (await interactions()).filter((i) => i.prospect_id === p.id);
  const T = await tournee();
  const dansTournee = T?.etapes?.some((e) => e.prospect.id === p.id);
  const premier = !inter.length && p.statut === 'À contacter';
  const histo = inter.map((i) => `<div class="ev"><div class="h">${dateFr(i.date, { day: 'numeric', month: 'short', year: 'numeric' })} · ${esc(i.type || '')}${i.commercial_prenom ? ' · ' + esc(i.commercial_prenom) : ''}</div>
      <div class="t">${esc(i.resultat || (i.statut_envoi ? 'Email ' + i.statut_envoi.toLowerCase() : ''))}${i.objet ? ' · ' + esc(i.objet) : ''}${i.date_rdv ? ' · RDV le ' + dateFr(i.date_rdv) + ' à ' + heureFr(i.date_rdv) : ''}</div>
      ${i.commentaire ? `<div class="c">${esc(i.commentaire)}</div>` : ''}</div>`).join('');
  main.innerHTML = `<a class="fil" href="#/prospects"><span class="ico">arrow_back</span>Prospects</a>
    <div class="carte"><div style="display:flex;gap:14px;align-items:flex-start">
      <div class="score ${p.score == null || p.score < 30 ? 'bas' : ''}" style="width:52px;height:52px;font-size:16px">${p.score ?? '—'}</div>
      <div style="flex:1;min-width:0"><h1 style="font-size:22px;color:var(--nuit)">${esc(p.nom)}</h1>
        <p class="note">${esc([p.categorie, p.ville].filter(Boolean).join(' · '))}</p>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">${statutPastille(p.statut)}${p.palier_score ? `<span class="pastille p-neutre">${esc(p.palier_score)}</span>` : ''}${dansTournee ? '<span class="pastille p-fort">Dans ma tournée du jour</span>' : ''}${p.demande_entrante === 'Oui' ? '<span class="pastille p-retard">Demande entrante</span>' : ''}</div></div></div>
      ${p.prochaine_action ? `<div class="bloc"><h3><span class="ico">flag</span>Prochaine action</h3><p>${esc(p.prochaine_action)}${p.date_relance ? ' · relance le ' + dateFr(p.date_relance) : ''}</p></div>` : ''}
      <div class="rangee">
        ${p.telephone ? `<a class="btn btn-sec" href="${telLien(p.telephone)}"><span class="ico">call</span>Appeler</a>` : ''}
        <button class="btn btn-sec" data-email="${p.id}"><span class="ico">mail</span>Email</button>
        <a class="btn btn-sec" href="${lienItineraire(p)}" target="_blank" rel="noopener"><span class="ico">directions</span>Itinéraire</a>
        <button class="btn btn-principal" data-echange="${p.id}"><span class="ico">edit_note</span>Enregistrer un échange</button>
      </div></div>
    <div class="grille-2"><div>
      ${premier ? `<div class="carte forte"><h2><span class="ico">waving_hand</span>Premier contact</h2><p class="note" style="margin:-4px 0 10px">Appel, email ou courrier : aucun canal n'est obligatoire.</p>
        <div class="raccourcis" style="margin:0">
          ${p.telephone ? `<a href="${telLien(p.telephone)}"><span class="ico">call</span>Appeler</a>` : '<button disabled style="opacity:.5"><span class="ico">call</span>Pas de n°</button>'}
          <button data-email="${p.id}" data-modele="E0"><span class="ico">mail</span>Email E0</button>
          <a href="${N8N.r22}" target="_blank" rel="noopener"><span class="ico">local_post_office</span>Courrier</a></div></div>` : ''}
      <div class="carte"><h2><span class="ico">history</span>Historique · ${inter.length}</h2>${histo ? `<div class="histo">${histo}</div>` : '<div class="vide"><span class="ico">history</span>Aucun échange pour l\'instant.</div>'}</div>
    </div><div>
      <div class="carte"><h2><span class="ico">badge</span>Coordonnées</h2><dl class="infos">
        <dt><span class="ico">person</span>Gérant</dt><dd>${esc(p.gerant || 'inconnu')}</dd>
        <dt><span class="ico">call</span>Téléphone</dt><dd>${p.telephone ? `<a href="${telLien(p.telephone)}">${esc(tel(p.telephone))}</a>` : '—'}</dd>
        <dt><span class="ico">mail</span>Email</dt><dd>${p.email ? esc(p.email) : '—'}</dd>
        <dt><span class="ico">location_on</span>Adresse</dt><dd>${esc([p.adresse, [p.code_postal, p.ville].filter(Boolean).join(' ')].filter(Boolean).join(', ') || '—')}</dd>
        <dt><span class="ico">schedule</span>Horaires</dt><dd>${esc(p.horaires_ouverture || '—')}</dd>
        ${p.site_web ? `<dt><span class="ico">language</span>Site</dt><dd><a href="${esc(p.site_web)}" target="_blank" rel="noopener">${esc(p.site_web.replace(/^https?:\/\//, ''))}</a></dd>` : ''}</dl></div>
      <div class="carte"><h2><span class="ico">analytics</span>Pourquoi ce score</h2><p class="note" style="margin:0">${esc(p.criteres_score || 'Score non calculé.')}</p>${p.alertes ? `<div class="bloc"><h3><span class="ico">warning</span>Alertes</h3><p>${esc(p.alertes)}</p></div>` : ''}</div>
      <div class="carte"><h2><span class="ico">fact_check</span>Qualification<button class="plus btn btn-sec btn-petit" data-qualif="${p.id}" style="border:1px solid var(--ligne)">Compléter</button></h2><dl class="infos">
        <dt>Facture</dt><dd>${esc(p.facture_mensuelle_tranche || '—')}</dd><dt>Surface</dt><dd>${p.surface_m2 ? esc(p.surface_m2) + ' m²' : '—'}</dd><dt>Fin de contrat</dt><dd>${p.echeance_contrat ? dateFr(p.echeance_contrat, { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}</dd></dl>
        <p class="note">Le chiffrage est fait par le service études : aucun montant n'est communiqué au commerçant.</p>
        ${p.statut === 'Visité' ? `<div class="rangee"><a class="btn btn-sec" href="${N8N.r21}" target="_blank" rel="noopener"><span class="ico">assignment</span>Plan d'action</a><a class="btn btn-sec" href="${N8N.r18}" target="_blank" rel="noopener"><span class="ico">receipt_long</span>Facture et mini-bilan</a></div>` : ''}</div>
    </div></div>`;
}

async function vueNouveau(main) {
  if (!D.metiers) { const { data } = await sb.from('bareme_metiers').select('categorie'); D.metiers = [...new Set(['Boulangerie', 'Boucherie', 'Restaurant', 'Supérette', 'Pressing', 'Fleuriste', 'Coiffure', ...(data || []).map((x) => x.categorie)])].sort(); }
  main.innerHTML = `<a class="fil" href="#/prospects"><span class="ico">arrow_back</span>Prospects</a>
    <div class="entete"><div><h1>Ajouter un commerce</h1><p>Repéré sur le terrain ? Il entre dans ton portefeuille et sera scoré automatiquement.</p></div></div>
    <form class="carte" id="form-nouveau" style="max-width:640px">
      <div class="champ" style="margin-top:0"><label for="n-nom">Nom du commerce *</label><input id="n-nom" required /></div>
      <div class="champ"><label for="n-metier">Métier *</label><select id="n-metier" required><option value="">Choisir…</option>${D.metiers.map((m) => `<option>${esc(m)}</option>`).join('')}</select></div>
      <div class="champ"><label for="n-adresse">Adresse</label><input id="n-adresse" /></div>
      <div class="deux"><div class="champ"><label for="n-cp">Code postal *</label><input id="n-cp" inputmode="numeric" pattern="\\d{5}" required /></div><div class="champ"><label for="n-ville">Ville *</label><input id="n-ville" required /></div></div>
      <div class="champ"><label for="n-tel">Téléphone</label><input id="n-tel" inputmode="tel" placeholder="06 12 34 56 78" /></div>
      <div class="champ"><label for="n-note">Ce que tu as repéré</label><textarea id="n-note" placeholder="Vitrine éclairée la nuit, gérant intéressé…"></textarea></div>
      <button class="btn btn-principal btn-plein" style="margin-top:16px" type="submit"><span class="ico">add_business</span>Ajouter au portefeuille</button></form>`;
  $('form-nouveau').addEventListener('submit', async (e) => {
    e.preventDefault();
    const brut = $('n-tel').value.replace(/[\s.\-]/g, '');
    let t = null; if (brut) { if (/^0[1-9]\d{8}$/.test(brut)) t = '+33' + brut.slice(1); else if (/^\+33[1-9]\d{8}$/.test(brut)) t = brut; else return toast('Numéro de téléphone invalide.', true); }
    if (!/^\d{5}$/.test($('n-cp').value.trim())) return toast('Code postal sur 5 chiffres.', true);
    const b = e.submitter; b.disabled = true;
    const { data, error } = await sb.from('prospects').insert({ nom: $('n-nom').value.trim(), categorie: $('n-metier').value, adresse: $('n-adresse').value.trim() || null, code_postal: $('n-cp').value.trim(), ville: $('n-ville').value.trim(), telephone: t, resume_besoin: $('n-note').value.trim() || null, source: 'Terrain', commercial_id: D.moi.role === 'Manager' ? null : D.moi.id }).select('id').maybeSingle();
    b.disabled = false;
    if (error) return toast(error.code === '42501' ? "Ce commerce est hors de ta zone : demande à Marc de l'ajouter." : "Le commerce n'a pas pu être ajouté : " + error.message, true);
    invalider(); toast('Commerce ajouté à ton portefeuille.'); location.hash = data?.id ? '#/prospect/' + data.id : '#/prospects';
  });
}

/* Feuilles : email, échange, qualification */
const MODELES = [['E0', 'Premier contact'], ['E8', "Suite à l'appel : infos demandées"], ['E1', 'Confirmation de RDV'], ['E2', 'Récapitulatif de visite'], ['E3', "Plan d'action (sans montant)"], ['E4', 'Relance']];
async function feuilleEmail(pid, modele) {
  const ps = await prospects(); const p = ps.find((x) => x.id === Number(pid)) || {};
  if (!p.email) return toast("Pas d'adresse email pour ce commerce : ajoute-la via « Enregistrer un échange » ou appelle-le.", true);
  const defaut = modele || (p.statut === 'RDV Obtenu' ? 'E1' : p.statut === 'Visité' ? 'E2' : (p.nb_interactions ? 'E8' : 'E0'));
  feuille(`<h2>Préparer un email</h2><p class="note">${esc(p.nom)} · ${esc(p.email)}</p>
    <div class="champ"><label>Modèle</label><div class="puces" id="e-modele">${MODELES.map(([c, l]) => `<button type="button" data-v="${c}" class="${c === defaut ? 'actif' : ''}">${c} · ${esc(l)}</button>`).join('')}</div></div>
    <div class="champ"><label for="e-consigne">Consigne pour l'assistant (facultatif)</label><textarea id="e-consigne" placeholder="Ex. : il veut des infos sur l'éclairage, rappeler qu'on passe jeudi…"></textarea></div>
    <p class="note">L'assistant rédige le brouillon dans Gmail en quelques instants. Tu le relis avant de l'envoyer. Aucun prix ni montant n'est jamais écrit.</p>
    <div class="boutons-feuille"><button class="btn btn-sec" data-fermer>Annuler</button><button class="btn btn-principal" id="e-ok"><span class="ico">auto_awesome</span>Préparer le brouillon</button></div>`,
  async (ev, v) => {
    const ok = ev.target.closest('#e-ok'); if (!ok) return;
    ok.disabled = true;
    try {
      const r = await rpc('front_demander_email', { p_prospect_id: p.id, p_code_modele: valPuce(v, 'e-modele') || defaut, p_consigne: v.querySelector('#e-consigne').value.trim() || null });
      if (!r.deja_demande) fetch(N8N.emailDemande, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ interaction_id: r.interaction_id }), keepalive: true }).catch(() => {});
      v.remove(); D.inter = null; toast(r.deja_demande ? 'Un brouillon est déjà en préparation pour ce commerce.' : 'Demande envoyée : le brouillon arrive dans Gmail sous peu.');
    } catch (err) { ok.disabled = false; toast(err.message, true); }
  });
}

async function feuilleEchange(pid, typeDefaut) {
  const ps = await prospects(); const p = ps.find((x) => x.id === Number(pid)); if (!p) return;
  const objs = await objections();
  const ISSUES = { Appel: ['RDV pris', 'Email demandé', 'À rappeler', 'Absent / pas joignable', 'Refus', 'Ne plus contacter (STOP)'], Visite: ['Visite faite : reçu par le commerçant', 'RDV pris', 'À repasser', 'Absent', 'Refus', 'Ne plus contacter (STOP)'] };
  const v = feuille(`<h2>Enregistrer un échange</h2><p class="note">${esc(p.nom)} · ${esc(p.ville || '')}</p>
    <div class="champ"><label>Type</label><div class="puces" id="x-type">${['Appel', 'Visite'].map((t) => `<button type="button" data-v="${t}" class="${t === (typeDefaut || 'Appel') ? 'actif' : ''}">${t}</button>`).join('')}</div></div>
    <div class="champ"><label>Issue</label><div class="puces" id="x-issue"></div></div>
    <div class="champ" id="x-motif-bloc" hidden><label for="x-motif">Motif du refus</label><select id="x-motif">${['Pas le temps', 'Déjà accompagné', 'Pas convaincu', 'Budget', 'Autre'].map((m) => `<option>${m}</option>`).join('')}</select></div>
    <div class="champ" id="x-rdv-bloc" hidden><label for="x-rdv">Date et heure</label><input type="datetime-local" id="x-rdv" /></div>
    <div class="champ" id="x-email-bloc" hidden><label for="x-email">Email du commerçant</label><input type="email" id="x-email" value="${esc(p.email || '')}" placeholder="contact@commerce.fr" /></div>
    <div class="champ"><label for="x-inter">Interlocuteur</label><select id="x-inter"><option value="">—</option><option>Gérant</option><option>Salarié</option><option>Autre</option></select></div>
    <div class="champ"><label>Intérêt</label><div class="puces" id="x-interet" data-optionnel="1"><button type="button" data-v="Faible">Faible</button><button type="button" data-v="Moyen">Moyen</button><button type="button" data-v="Fort">Fort</button></div></div>
    <div class="champ"><label for="x-obj">Objection rencontrée</label><select id="x-obj"><option value="">Aucune</option>${objs.map((o) => `<option value="${esc(o.code)}">${esc(o.objection)}</option>`).join('')}<option value="__autre">Autre (nouvelle objection)…</option></select>
      <input id="x-obj-autre" placeholder="Ce que le gérant a dit" style="margin-top:8px" hidden /></div>
    <div class="champ"><label for="x-notes">Notes</label><textarea id="x-notes" placeholder="Ce que le commerçant a dit, contraintes, créneaux…"></textarea></div>
    <div class="boutons-feuille"><button class="btn btn-sec" data-fermer>Annuler</button><button class="btn btn-principal" id="x-ok"><span class="ico">task_alt</span>Enregistrer</button></div>`,
  async (ev, v) => {
    const ok = ev.target.closest('#x-ok'); if (!ok) return;
    const issue = valPuce(v, 'x-issue'); if (!issue) return toast("Choisis l'issue de l'échange.", true);
    const sel = v.querySelector('#x-obj').value, rdv = v.querySelector('#x-rdv').value;
    ok.disabled = true;
    try {
      const r = await rpc('front_enregistrer_issue', {
        p_prospect_id: p.id, p_type: valPuce(v, 'x-type'), p_issue: issue,
        p_interlocuteur: v.querySelector('#x-inter').value || null, p_interet: valPuce(v, 'x-interet'),
        p_motif_refus: /refus/i.test(issue) ? v.querySelector('#x-motif').value : null,
        p_date_rdv: rdv ? new Date(rdv).toISOString() : null,
        p_email: v.querySelector('#x-email').value.trim() || null,
        p_notes: v.querySelector('#x-notes').value.trim() || null,
        p_objection: sel === '__autre' ? (v.querySelector('#x-obj-autre').value.trim() || null) : (sel || null),
      });
      v.remove(); invalider();
      toast(`${r.nom || p.nom} : ${r.resultat || 'enregistré'}.${r.mail_prepare ? ' Email ' + r.mail_prepare + ' préparé en brouillon.' : ''}${r.objection_signalee ? ' Objection transmise à Marc.' : ''}`);
      router();
    } catch (err) { ok.disabled = false; toast(err.message, true); }
  });
  const maj = () => {
    const type = valPuce(v, 'x-type') || 'Appel', box = v.querySelector('#x-issue');
    if (box.dataset.type !== type) { box.dataset.type = type; box.innerHTML = ISSUES[type].map((i) => `<button type="button" data-v="${esc(i)}">${esc(i)}</button>`).join(''); }
    const i = valPuce(v, 'x-issue') || '';
    v.querySelector('#x-motif-bloc').hidden = !/refus/i.test(i);
    v.querySelector('#x-rdv-bloc').hidden = !/rdv|rappeler|repasser/i.test(i);
    v.querySelector('#x-email-bloc').hidden = !/email/i.test(i) || !!p.email;
    v.querySelector('#x-obj-autre').hidden = v.querySelector('#x-obj').value !== '__autre';
  };
  v.addEventListener('maj', maj); v.querySelector('#x-obj').addEventListener('change', maj); maj();
}

async function feuilleQualif(pid) {
  const ps = await prospects(); const p = ps.find((x) => x.id === Number(pid)); if (!p) return;
  feuille(`<h2>Compléter la qualification</h2><p class="note">${esc(p.nom)}</p>
    <div class="champ"><label>Facture mensuelle d'électricité</label><div class="puces" id="q-tranche">${['Moins de 300 €', '300 à 800 €', 'Plus de 800 €', 'Ne sait pas'].map((t) => `<button type="button" data-v="${t}" class="${p.facture_mensuelle_tranche === t ? 'actif' : ''}">${t}</button>`).join('')}</div></div>
    <div class="deux"><div class="champ"><label for="q-surface">Surface (m²)</label><input id="q-surface" inputmode="numeric" value="${esc(p.surface_m2 || '')}" /></div>
      <div class="champ"><label for="q-echeance">Fin du contrat</label><input type="date" id="q-echeance" value="${esc(p.echeance_contrat || '')}" /></div></div>
    <div class="champ"><label class="coche"><input type="checkbox" id="q-linky" /> Le gérant accepte l'accès aux données Linky</label></div>
    <p class="note">Information interne pour le service études : elle n'est jamais présentée au commerçant comme un montant d'économie.</p>
    <div class="boutons-feuille"><button class="btn btn-sec" data-fermer>Annuler</button><button class="btn btn-principal" id="q-ok"><span class="ico">save</span>Enregistrer</button></div>`,
  async (ev, v) => {
    const ok = ev.target.closest('#q-ok'); if (!ok) return; ok.disabled = true;
    try {
      const s = v.querySelector('#q-surface').value.trim();
      await rpc('front_completer_visite', { p_prospect_id: p.id, p_tranche: valPuce(v, 'q-tranche'), p_surface: s ? Number(s) : null, p_echeance: v.querySelector('#q-echeance').value || null, p_accord_linky: v.querySelector('#q-linky').checked });
      v.remove(); invalider(); toast('Qualification enregistrée.'); router();
    } catch (err) { ok.disabled = false; toast(err.message, true); }
  });
}
