/* =========================================================
   1 · MA JOURNÉE
   ========================================================= */
async function vueJournee(main) {
  const [ps, inter, t] = await Promise.all([prospects(), interactions(), tournee()]);
  let act = null; try { act = D.activite || (D.activite = await rpc('front_mon_activite', { p_periode: 'mois', p_commercial_id: null })); } catch {}
  const af = calculerAFaire(ps, inter); badgeAFaire = af.length; dessinerNav('journee');
  const prets = brouillonsPrets(inter), moi = D.moi;
  const rdv = act?.objectifs?.find((o) => o.code === 'rdv');
  const auj = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const prochain = t?.etapes?.find((e) => e.statut === 'En cours') || t?.etapes?.find((e) => e.statut === 'À visiter' || e.statut === 'Reporté');

  let carteTournee;
  if (!t || !t.id || t.statut === 'Proposée' || t.statut === 'Annulée') carteTournee = cartePlanJournee(t, af, prets);
  else {
    const n = t.nb_etapes || 0, ok = t.nb_visitees || 0;
    carteTournee = `<div class="carte forte"><h2><span class="ico">route</span>Ma tournée · ${esc(t.statut)}<a class="plus" href="#/tournee">Ouvrir</a></h2>
      <div class="prog-ligne"><b>${ok} / ${n}</b> commerces visités${t.fin_estimee ? ` · fin vers ${heure(t.fin_estimee)}` : ''}</div>
      <div class="barre-prog"><span style="width:${n ? Math.round(ok / n * 100) : 0}%"></span></div>
      ${prochain ? `<div class="bloc"><h3><span class="ico">storefront</span>Prochain commerce</h3><p><b>${esc(prochain.prospect.nom)}</b> · ${esc(prochain.prospect.ville || '')} ${prochain.heure_prevue ? '· ' + heure(prochain.heure_prevue) : ''}</p></div>
        <div class="rangee"><a class="btn btn-sec" href="${lienItineraire(prochain.prospect)}" target="_blank" rel="noopener"><span class="ico">directions</span>Itinéraire</a><a class="btn btn-principal" href="#/tournee"><span class="ico">play_arrow</span>Continuer la tournée</a></div>` : '<p class="note">Toutes les étapes sont traitées. Bravo !</p>'}</div>`;
  }

  const listeAF = af.slice(0, 4).map(ligneAFaire).join('') || `<div class="vide"><span class="ico">check_circle</span>Rien d'urgent : tout est à jour.</div>`;
  const listeMails = prets.slice(0, 3).map((i) => `<a class="ligne" href="#/brouillons"><span class="ico type ia">drafts</span><div class="corps"><div class="t">${esc(i.objet || 'Email')}</div><div class="d">${esc(i.modele_code || '')} · ${esc(i.commerce_nom || '')}</div></div><span class="ico">chevron_right</span></a>`).join('')
    || `<div class="vide"><span class="ico">mark_email_read</span>Aucun email à relire.</div>`;

  main.innerHTML = `
    <div class="entete"><div><h1>Bonjour ${esc(moi?.prenom || '')}</h1><p>${esc(auj.charAt(0).toUpperCase() + auj.slice(1))}${moi?.zones ? ' · ' + esc(moi.zones) : ''}</p></div>
      ${rdv ? `<div class="carte" style="margin:0;min-width:220px;padding:12px 14px"><div class="prog-ligne"><b>${rdv.realise} RDV</b> sur ${rdv.objectif ?? '—'} ce mois-ci</div><div class="barre-prog"><span style="width:${rdv.objectif ? Math.min(100, Math.round(rdv.realise / rdv.objectif * 100)) : 0}%"></span></div></div>` : ''}</div>
    <div class="grille-2"><div>
      ${carteTournee}
      <div class="carte"><h2><span class="ico">checklist</span>À faire aujourd'hui · ${af.length}<a class="plus" href="#/a-faire">Tout voir</a></h2>${listeAF}</div>
    </div><div>
      <div class="raccourcis">
        <a href="#/prospects?email=1"><span class="ico">mail</span>Email</a>
        <a href="#/nouveau"><span class="ico">add_business</span>Nouveau commerce</a>
        <a href="#/objections"><span class="ico">forum</span>Objections</a>
      </div>
      <div class="carte"><h2><span class="ico">drafts</span>Mails à relire · ${prets.length}<a class="plus" href="#/brouillons">Tout voir</a></h2>${listeMails}
        ${brouillonsEnCours(inter).length ? `<p class="note">${brouillonsEnCours(inter).length} autre(s) en cours de rédaction par l'assistant.</p>` : ''}</div>
    </div></div>`;
}
/* Plan de journée proposé : le commercial coche ce qu'il fait, valide, écarte ou regénère sa tournée */
const ORIGINES = { IA: "Proposée par l'assistant", 'Critères': 'Générée selon tes critères', Commercial: 'Composée par toi' };
const cochesPlan = () => { try { return JSON.parse(localStorage.getItem('plan-' + AUJ()) || '{}'); } catch { return {}; } };
function cocherPlan(cle) { const c = cochesPlan(); c[cle] = !c[cle]; try { localStorage.setItem('plan-' + AUJ(), JSON.stringify(c)); } catch {} return c[cle]; }
function cartePlanJournee(t, af, prets) {
  const c = cochesPlan();
  const appels = af.filter((x) => x.prio <= 3), prep = af.filter((x) => x.prio >= 4);
  const noms = (l) => l.slice(0, 3).map((x) => esc(x.p.nom)).join(', ') + (l.length > 3 ? '…' : '');
  const propose = t && t.id && t.statut === 'Proposée';
  const ligne = (cle, ico, quand, titre, detail, lien) => `<div class="ligne plan ${c[cle] ? 'fait' : ''}">
      <button class="coche-plan" data-plan="${cle}" title="Marquer comme fait" aria-pressed="${!!c[cle]}"><span class="ico">${c[cle] ? 'check_circle' : 'radio_button_unchecked'}</span></button>
      <a class="corps" href="${lien}" style="text-decoration:none;color:inherit"><div class="d" style="margin:0">${quand}</div><div class="t">${titre}</div><div class="d">${detail}</div></a></div>`;
  let lignes = '';
  if (appels.length) lignes += ligne('appels', 'call', 'Avant de partir · 8 h 30', `${appels.length} appel(s) et relance(s)`, noms(appels), '#/a-faire');
  lignes += propose
    ? ligne('tournee', 'route', `Tournée · ${heure(t.etapes?.[0]?.heure_prevue) || '9 h'} → ${heure(t.fin_estimee)}`, `${t.nb_etapes} commerce(s)${t.distance_km != null ? ' · ' + String(t.distance_km).replace('.', ',') + ' km' : ''}`,
        esc((t.etapes || []).slice(0, 4).map((e) => e.prospect.nom).join(' → ')) + (t.nb_etapes > 4 ? '…' : ''), '#/tournee')
    : ligne('tournee', 'route', 'Tournée', t?.statut === 'Annulée' ? 'Tu as écarté la proposition du jour' : 'Pas encore de tournée', 'Génère-la selon ta charge de travail, ou compose-la toi-même.', '#/tournee');
  if (prets.length || prep.length) lignes += ligne('fin', 'drafts', 'En fin de journée', [prets.length ? `${prets.length} mail(s) à relire` : '', prep.length ? `${prep.length} dossier(s) à préparer` : ''].filter(Boolean).join(' · '), prep.length ? noms(prep) : 'Brouillons rédigés par l\'assistant', prets.length ? '#/brouillons' : '#/a-faire');
  const actions = propose
    ? `<button class="btn btn-clair" data-valider="${t.id}"><span class="ico">check</span>Valider ma journée</button>
       <button class="btn btn-sec-sombre" data-generer="autre"><span class="ico">autorenew</span>Une autre tournée</button>
       <button class="btn btn-sec-sombre" data-annuler="${t.id}"><span class="ico">close</span>Pas de tournée aujourd'hui</button>`
    : `<button class="btn btn-clair" data-generer="1"><span class="ico">auto_awesome</span>Générer ma tournée</button>
       <a class="btn btn-sec-sombre" href="#/prospects?composer=1"><span class="ico">edit_location_alt</span>La composer moi-même</a>`;
  return `<div class="carte sombre plan-jour"><h2><span class="ico">auto_awesome</span>Ma journée proposée${propose && t.origine ? `<span class="pastille p-ia" style="margin-left:auto">${esc(ORIGINES[t.origine] || '')}</span>` : ''}</h2>
    ${propose && t.brief_ia ? `<p style="margin:0 0 10px;white-space:pre-line">${esc(t.brief_ia)}</p>` : propose ? '<p class="note" style="margin:0 0 10px">L\'assistant rédige les briefs de la tournée…</p>' : ''}
    <div class="plan-lignes">${lignes}</div>
    <div class="rangee">${actions}</div></div>`;
}
function ligneAFaire(x) {
  return `<div class="ligne"><span class="ico type ${x.urgent ? 'urgent' : ''}">${x.ico}</span>
    <a class="corps" href="#/prospect/${x.p.id}" style="text-decoration:none;color:inherit"><div class="t">${esc(x.p.nom)}</div><div class="d">${esc(x.titre)} · ${esc(x.detail)}${x.p.ville ? ' · ' + esc(x.p.ville) : ''}</div></a>
    ${x.p.telephone ? `<a class="btn btn-sec btn-petit" href="${telLien(x.p.telephone)}" title="Appeler"><span class="ico">call</span></a>` : ''}
    ${x.relance ? `<button class="btn btn-sec btn-petit" data-relance="${x.p.id}" title="Relance faite"><span class="ico">done</span></button>` : ''}</div>`;
}

async function vueAFaire(main) {
  const [ps, inter] = await Promise.all([prospects(), interactions()]);
  const af = calculerAFaire(ps, inter); badgeAFaire = af.length; dessinerNav('journee');
  const groupes = [['Urgent', af.filter((x) => x.prio <= 2)], ['Relances', af.filter((x) => x.prio === 3)], ['À préparer', af.filter((x) => x.prio >= 4)]];
  main.innerHTML = `<a class="fil" href="#/"><span class="ico">arrow_back</span>Ma journée</a>
    <div class="entete"><div><h1>À faire</h1><p>${af.length} action(s) · les visites sont dans Tournée</p></div></div>
    ${af.length ? groupes.filter(([, l]) => l.length).map(([t, l]) => `<div class="carte"><h2>${t} · ${l.length}</h2>${l.map(ligneAFaire).join('')}</div>`).join('')
      : '<div class="vide"><span class="ico">check_circle</span>Tout est à jour.</div>'}
    <p class="note">Une relance validée planifie automatiquement la suivante (3 jours ouvrés, 3 relances au maximum) et prépare l'email E4 si le commerçant a une adresse.</p>`;
}

async function vueBrouillons(main) {
  const inter = await interactions();
  const prets = brouillonsPrets(inter), encours = brouillonsEnCours(inter);
  main.innerHTML = `<a class="fil" href="#/"><span class="ico">arrow_back</span>Ma journée</a>
    <div class="entete"><div><h1>Relire et envoyer</h1><p>L'assistant rédige, tu relis et tu envoies depuis Gmail. Rien ne part sans toi.</p></div>
      <a class="btn btn-principal" href="https://mail.google.com/mail/u/0/#drafts" target="_blank" rel="noopener"><span class="ico">open_in_new</span>Ouvrir les brouillons Gmail</a></div>
    ${prets.map((i) => `<div class="carte brouillon"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center">
        <span class="pastille p-ia"><span class="ico" style="font-size:14px">auto_awesome</span>${esc(i.modele_code || 'Email')} · rédigé par l'assistant</span><span class="note">${dateFr(i.date)}</span></div>
        <h2 style="margin:10px 0 0">${esc(i.objet || '(sans objet)')}</h2>
        <div class="d note">Pour <a href="#/prospect/${i.prospect_id}">${esc(i.commerce_nom || 'le commerce')}</a></div>
        <div class="apercu">${esc(i.corps)}</div>
        <details style="margin-top:6px"><summary class="note" style="cursor:pointer">Lire en entier</summary><div class="bloc"><p>${esc(i.corps)}</p></div></details></div>`).join('')
      || '<div class="vide"><span class="ico">mark_email_read</span>Aucun brouillon à relire.</div>'}
    ${encours.length ? `<div class="carte"><h2><span class="ico">hourglass_top</span>En cours de rédaction · ${encours.length}</h2>${encours.map((i) => `<div class="ligne"><span class="ico type ia">edit_note</span><div class="corps"><div class="t">${esc(i.commerce_nom || '')}</div><div class="d">Modèle ${esc(i.modele_code || '')} · demandé le ${dateFr(i.date)}</div></div></div>`).join('')}<p class="note">Le brouillon arrive dans Gmail en quelques minutes.</p></div>` : ''}`;
}

async function vueMoi(main) {
  const m = D.moi;
  main.innerHTML = `<a class="fil" href="#/"><span class="ico">arrow_back</span>Ma journée</a>
    <div class="carte" style="display:flex;gap:14px;align-items:center"><span class="avatar" style="width:56px;height:56px;font-size:18px">${esc(initiales(m))}</span>
      <div><h1 style="font-size:20px;color:var(--nuit)">${esc(m.prenom)} ${esc(m.nom || '')}</h1><p class="note">${esc(m.role)} · ${esc(m.email || '')}</p></div></div>
    <div class="carte"><dl class="infos">
      <dt><span class="ico">map</span>Zones</dt><dd>${esc(m.zones || '—')}</dd>
      <dt><span class="ico">flag</span>Objectif</dt><dd>${m.objectif ? esc(m.objectif) + ' RDV par mois' : '—'}</dd></dl></div>
    ${m.role === 'Manager' ? '<a class="btn btn-sec btn-plein" href="./pilotage.html" style="margin-bottom:10px"><span class="ico">groups</span>Espace manager</a>' : ''}
    <div class="carte"><h2><span class="ico">install_mobile</span>Sur iPhone</h2><p class="note" style="margin:0">Ouvre l'app dans Safari, puis Partager › Sur l'écran d'accueil.</p></div>
    <button class="btn btn-sec btn-plein" id="deconnexion"><span class="ico">logout</span>Se déconnecter</button>
    <p class="note" style="text-align:center;margin-top:16px">Version 3 · <a href="./v1.html">ancienne version</a></p>`;
}
