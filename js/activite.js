/* =========================================================
   4 · ACTIVITÉ
   ========================================================= */
let periodeA = 'mois', commercialA = null;
async function vueActivite(main) {
  const manager = D.moi.role === 'Manager';
  let equipe = [];
  if (manager) { const ps = await prospects(); const m = new Map(); ps.forEach((p) => p.commercial_id && m.set(p.commercial_id, `${p.commercial_prenom || ''} ${p.commercial_nom || ''}`.trim())); equipe = [...m.entries()]; if (!commercialA && equipe.length) commercialA = equipe[0][0]; }
  const a = await rpc('front_mon_activite', { p_periode: periodeA, p_commercial_id: manager ? commercialA : null });
  if (!manager && periodeA === 'mois') D.activite = a;
  const obj = a.objectifs || [], vs = a.visites_par_semaine || [], f = a.entonnoir || {}, of = a.objections_frequentes || [];
  const maxV = Math.max(1, ...vs.map((x) => x.visites || 0));
  const maxF = Math.max(1, f.a_visiter || 0, f.visites || 0, f.rdv || 0, f.signes || 0);
  const ico = { rdv: 'event_available', visites: 'storefront', relances: 'replay', signatures: 'verified' };
  main.innerHTML = `<div class="entete"><div><h1>${manager ? 'Activité de l\'équipe' : 'Mon activité'}</h1><p>${esc(a.commercial || '')} · du ${dateFr(a.du)} au ${dateFr(a.au)}</p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        ${manager ? `<select id="a-com" style="font:inherit;padding:9px 10px;border:1px solid var(--ligne);border-radius:10px">${equipe.map(([id, n]) => `<option value="${id}" ${id === commercialA ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>` : ''}
        <div class="bascule" style="margin:0"><button data-periode="semaine" class="${periodeA === 'semaine' ? 'actif' : ''}">Semaine</button><button data-periode="mois" class="${periodeA === 'mois' ? 'actif' : ''}">Mois</button></div></div></div>
    <div class="kpis quatre">${obj.map((o) => `<div class="kpi"><div class="lib" style="display:flex;align-items:center;gap:6px;margin:0 0 6px"><span class="ico" style="font-size:18px;color:var(--sauge-fonce)">${ico[o.code] || 'flag'}</span>${esc(o.libelle)}</div>
        <div class="val">${o.realise}${o.objectif ? `<small> / ${o.objectif}</small>` : ''}</div>
        ${o.objectif ? `<div class="barre-prog"><span style="width:${Math.min(100, Math.round(o.realise / o.objectif * 100))}%"></span></div>` : '<div class="lib">pas d\'objectif fixé</div>'}</div>`).join('')}</div>
    <div class="grille-2"><div>
      <div class="carte"><h2><span class="ico">bar_chart</span>Visites par semaine</h2>
        <div class="barres">${vs.map((x, k) => `<div class="b ${k === vs.length - 1 ? 'courante' : ''}"><b>${x.visites}</b><span class="col" style="height:${Math.round((x.visites || 0) / maxV * 100)}%"></span>${esc(String(x.semaine || '').replace(/^\d{4}-/, ''))}</div>`).join('')}</div></div>
      <div class="carte entonnoir"><h2><span class="ico">filter_alt</span>Entonnoir</h2>
        ${[['À visiter', f.a_visiter], ['Visités', f.visites], ['RDV', f.rdv], ['Signés', f.signes]].map(([l, n]) => `<div class="et"><span class="lib">${l}</span><div class="bar"><span style="width:${Math.max(8, Math.round((n || 0) / maxF * 100))}%">${n ?? 0}</span></div></div>`).join('')}</div>
    </div><div>
      <div class="carte"><h2><span class="ico">forum</span>Objections fréquentes</h2>
        ${of.length ? of.map((o, k) => `<div class="ligne"><span class="type num-obj">${k + 1}</span><div class="corps"><div class="t" style="white-space:normal">${esc(o.objection || o.libelle || '')}</div><div class="d">${esc(o.nb ?? '')} fois${o.code ? ' · ' + esc(o.code) : ''}</div></div></div>`).join('')
          : '<div class="vide"><span class="ico">forum</span>Aucune objection enregistrée sur la période.</div>'}
        <a class="btn btn-sec btn-plein" style="margin-top:12px" href="#/objections"><span class="ico">menu_book</span>Revoir les réponses</a></div>
      ${manager ? '<a class="btn btn-principal btn-plein" href="./pilotage.html"><span class="ico">groups</span>Espace manager : zones, objectifs, reprises</a>' : '<p class="note">Le lundi matin, tu reçois aussi ce bilan par email.</p>'}
    </div></div>`;
  $('a-com')?.addEventListener('change', (e) => { commercialA = Number(e.target.value); router(); });
}

/* ---------- Actions communes (délégation) ---------- */
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b || b.closest('.voile')) return;
  try {
    if (b.id === 'deconnexion' || b.id === 'deconnexion-side') { await sb.auth.signOut(); location.hash = '#/'; return location.reload(); }
    if (b.dataset.mode) { modeTournee = b.dataset.mode; return router(); }
    if (b.dataset.onglet) { ongletP = b.dataset.onglet; return router(); }
    if (b.dataset.filtre) { filtreP = b.dataset.filtre; return router(); }
    if (b.dataset.periode) { periodeA = b.dataset.periode; return router(); }
    if (b.dataset.plan) { const fait = cocherPlan(b.dataset.plan); b.closest('.ligne').classList.toggle('fait', fait); b.querySelector('.ico').textContent = fait ? 'check_circle' : 'radio_button_unchecked'; return; }
    if (b.dataset.generer) return feuilleGenerer(b.dataset.generer === 'autre');
    if (b.dataset.annuler) { if (!confirmer("Écarter la tournée proposée ? Tu pourras en générer une autre ou composer la tienne.")) return; b.disabled = true; await rpc('front_annuler_tournee', { p_tournee_id: Number(b.dataset.annuler) }); D.tournee = undefined; toast('Tournée écartée.'); return router(); }
    if (b.dataset.email) return feuilleEmail(b.dataset.email, b.dataset.modele);
    if (b.dataset.echange) return feuilleEchange(b.dataset.echange);
    if (b.dataset.qualif) return feuilleQualif(b.dataset.qualif);
    if (b.dataset.valider) { b.disabled = true; await rpc('front_valider_tournee', { p_tournee_id: Number(b.dataset.valider) }); D.tournee = undefined; toast('Tournée validée. Bonne route !'); return router(); }
    if (b.dataset.demarrer) { b.disabled = true; await rpc('front_maj_etape', { p_etape_id: Number(b.dataset.demarrer), p_statut: 'En cours' }); await router(); return document.querySelector('.etape.encours')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    if (b.dataset.reporter) { const motif = prompt('Motif du report (facultatif) :', ''); if (motif === null) return; b.disabled = true; await rpc('front_maj_etape', { p_etape_id: Number(b.dataset.reporter), p_statut: 'Reporté', p_motif: motif }); toast('Étape reportée.'); return router(); }
    if (b.dataset.visite) { const T = await tournee(); const et = T.etapes.find((x) => String(x.id) === b.dataset.visite); return feuilleEchange(et.prospect.id, 'Visite'); }
    if (b.dataset.relance) { b.disabled = true; const r = await rpc('front_traiter_relance', { p_prospect_id: Number(b.dataset.relance) }); invalider(); toast(r?.passe_en_nurturing ? 'Dernière relance : le commerce passe en nurturing.' : `Relance n° ${r?.relance_n ?? ''} notée, la suivante est planifiée.`); return router(); }
    if (b.dataset.prendre) { b.disabled = true; await rpc('front_prendre_reserve', { p_prospect_id: Number(b.dataset.prendre) }); invalider(); toast('Commerce ajouté à ton portefeuille.'); return router(); }
    if (b.dataset.reprise) { const motif = prompt('Pourquoi veux-tu reprendre ce commerce ?', 'Je passe dans le secteur cette semaine.'); if (motif === null) return; b.disabled = true; await rpc('front_demander_reprise', { p_prospect_id: Number(b.dataset.reprise), p_motif: motif }); toast('Demande envoyée à Marc.'); return router(); }
  } catch (err) { b.disabled = false; toast(err.message || 'Action impossible.', true); }
});
/* Choix du commerce pour le raccourci Email */
document.addEventListener('click', (e) => {
  const a = e.target.closest('a.ligne[href^="#/prospect/"]');
  if (a && /email=1/.test(location.hash)) { e.preventDefault(); feuilleEmail(a.getAttribute('href').split('/').pop()); }
});

/* ---------- Connexion et démarrage ---------- */
function ecranConnexion(message) {
  document.body.classList.remove('connecte'); $('barre').hidden = true; $('onglets').hidden = true;
  $('main').innerHTML = `<div class="connexion"><form class="boite" id="form-connexion">
    <img data-logo alt="Eco-Locaux Prospection" />
    <h1>Connexion</h1><p>Entre ton adresse email : tu reçois un lien pour te connecter, sans mot de passe.</p>
    ${message ? `<div class="vide" style="margin:12px 0"><span class="ico">info</span>${esc(message)}</div>` : ''}
    <div class="champ"><label for="c-email">Adresse email</label><input type="email" id="c-email" required autocomplete="email" placeholder="prenom@eco-locaux.fr" /></div>
    <button class="btn btn-principal btn-plein" style="margin-top:14px" type="submit"><span class="ico">mail</span>Recevoir mon lien de connexion</button>
    <p class="note" style="margin-top:14px">Le lien est valable une heure. Ouvre-le sur l'appareil où tu veux utiliser l'app.</p></form></div>`;
  $('main').style.padding = '0'; $('main').style.maxWidth = 'none'; poserLogos();
  $('form-connexion').addEventListener('submit', async (e) => {
    e.preventDefault(); const b = e.submitter; b.disabled = true; const adresse = $('c-email').value.trim();
    const { error } = await sb.auth.signInWithOtp({ email: adresse, options: { emailRedirectTo: location.href.split('#')[0] } });
    b.disabled = false;
    if (error) return toast(error.message, true);
    $('form-connexion').innerHTML = `<img data-logo alt="" /><h1>Vérifie ta boîte mail</h1><p>Un lien de connexion vient d'être envoyé à <b>${esc(adresse)}</b>.</p>`; poserLogos();
  });
}
let demarre = false;
async function demarrer() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { demarre = false; return ecranConnexion(); }
  if (demarre) return; demarre = true;
  try { D.moi = await rpc('front_moi'); } catch (err) { D.moi = null; }
  if (!D.moi || !D.moi.id) { demarre = false; await sb.auth.signOut(); return ecranConnexion("Ce compte n'est pas rattaché à un commercial d'Eco-Locaux. Demande à Marc de t'ajouter."); }
  $('main').style.padding = ''; $('main').style.maxWidth = '';
  document.body.classList.add('connecte'); $('barre').hidden = false; $('onglets').hidden = false;
  $('avatar').textContent = $('side-avatar').textContent = initiales(D.moi);
  $('side-nom').textContent = `${D.moi.prenom} ${D.moi.nom || ''}`.trim(); $('side-zone').textContent = D.moi.zones || D.moi.role;
  router();
  prospects().then(async (ps) => { badgeAFaire = calculerAFaire(ps, await interactions()).length; if (!/^#\/?$/.test(location.hash || '#/')) dessinerNav(routes().find(([re]) => re.test((location.hash.slice(1) || '/').split('?')[0]))?.[1]); }).catch(() => {});
}
sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') demarrer(); });
demarrer();
