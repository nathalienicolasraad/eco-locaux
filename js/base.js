/* Eco-Locaux Prospection · V3 (parcours commercial : Ma journée, Tournée, Prospects, Activité)
   Clé publique Supabase : toutes les données passent par la RLS et les fonctions front_*. */
const SUPABASE_URL = 'https://zgcjffcbjgtgmkpczuon.supabase.co';
const SUPABASE_KEY = 'sb_publishable_fQpM9xhdyOlCj6dYZkml7A_xwJ-RnkH';
const N8N = {
  emailDemande: 'https://oreegami.app.n8n.cloud/webhook/eco-locaux-email-demande',
  r20: 'https://oreegami.app.n8n.cloud/webhook/6afd16ca-222e-4b84-90fb-41872c3aa440/chat',
  r18: 'https://oreegami.app.n8n.cloud/form/visite-sur-place',
  r21: 'https://oreegami.app.n8n.cloud/form/proposition-commerciale',
  r22: 'https://oreegami.app.n8n.cloud/form/premier-contact',
  tourneeBriefs: 'https://oreegami.app.n8n.cloud/webhook/eco-locaux-tournee-briefs',
};
let LOGO = '';
const poserLogos = () => LOGO && document.querySelectorAll('img[data-logo]').forEach((i) => { if (!i.src) i.src = LOGO; });
// Logo : repris de pilotage.html (même charte, évite de dupliquer l'image dans chaque page)
fetch('./pilotage.html').then((r) => r.text()).then((h) => { const m = h.match(/data:image\/png;base64,[^"]+/); if (!m) return; LOGO = m[0];
  document.getElementById('favicon').href = LOGO; document.getElementById('touchicon').href = LOGO; poserLogos(); }).catch(() => {});
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });

/* ---------- Outils ---------- */
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const AUJ = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });
const heure = (t) => t ? String(t).slice(0, 5).replace(':', ' h ') : '';
const dateFr = (d, opt) => d ? new Date(String(d).length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('fr-FR', opt || { day: 'numeric', month: 'short' }) : '';
const heureFr = (d) => d ? new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }).replace(':', ' h ') : '';
const tel = (t) => t ? String(t).replace(/^\+33/, '0').replace(/(\d{2})(?=\d)/g, '$1 ') : '';
const telLien = (t) => t ? 'tel:' + String(t).replace(/\s/g, '') : '';
const initiales = (m) => ((m?.prenom || '?')[0] + (m?.nom || '')[0]).toUpperCase();
const FINAUX = ['Refus', 'Ne plus contacter', 'Exclu'];

function toast(msg, erreur) {
  const t = $('toast'); t.textContent = msg; t.className = 'toast' + (erreur ? ' erreur' : ''); t.style.display = 'block';
  clearTimeout(toast.h); toast.h = setTimeout(() => (t.style.display = 'none'), 4500);
}
async function rpc(nom, args) {
  const { data, error } = await sb.rpc(nom, args || {});
  if (error) throw new Error(error.message || 'Erreur Supabase');
  if (data && data.ok === false) throw new Error(data.message || 'Action impossible.');
  return data;
}
function lienItineraire(p) {
  const dest = p.latitude && p.longitude ? `${p.latitude},${p.longitude}` : [p.adresse, p.code_postal, p.ville].filter(Boolean).join(' ');
  return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(dest);
}
function statutPastille(s) {
  if (!s) return '';
  const cls = s === 'RDV Obtenu' || s === 'Visité' ? 'p-ok' : FINAUX.includes(s) ? 'p-retard' : 'p-neutre';
  return `<span class="pastille ${cls}">${esc(s)}</span>`;
}

/* ---------- Données (cache léger, rechargé à chaque action) ---------- */
const D = { moi: null, prospects: null, inter: null, tournee: undefined, activite: null, objections: null, metiers: null };
const COLS = 'id,nom,categorie,adresse,code_postal,ville,telephone,email,site_web,gerant,horaires_ouverture,statut,score,palier_score,criteres_score,prochaine_action,alertes,eligibilite,demande_entrante,echeance_rappel,source,date_relance,derniere_action,nb_interactions,latitude,longitude,commercial_id,commercial_prenom,commercial_nom,zone,facture_mensuelle_tranche,surface_m2,echeance_contrat,resume_besoin,created_at';
async function prospects(force) {
  if (D.prospects && !force) return D.prospects;
  const { data, error } = await sb.from('v_prospects').select(COLS).order('score', { ascending: false, nullsFirst: false });
  if (error) throw error; return (D.prospects = data || []);
}
async function interactions(force) {
  if (D.inter && !force) return D.inter;
  const { data, error } = await sb.from('v_interactions').select('id,prospect_id,commercial_id,date,type,resultat,objet,corps,commentaire,interet,motif_refus,statut_envoi,redige_par_assistant,date_rdv,interlocuteur,commerce_nom,commercial_prenom,modele_code,created_at')
    .order('date', { ascending: false }).order('id', { ascending: false }).limit(400);
  if (error) throw error; return (D.inter = data || []);
}
async function tournee(force) {
  if (D.tournee !== undefined && !force) return D.tournee;
  try { D.tournee = await rpc('front_ma_tournee', {}); } catch { D.tournee = null; }
  return D.tournee;
}
function invalider() { D.prospects = null; D.inter = null; D.tournee = undefined; D.activite = null; }

/* À faire : ce que le commercial doit traiter aujourd'hui (hors visites de la tournée) */
function calculerAFaire(ps, inter) {
  const auj = AUJ(), out = new Map();
  const ajouter = (p, o) => { const prev = out.get(p.id); if (!prev || o.prio < prev.prio) out.set(p.id, { p, ...o }); };
  const parId = new Map(ps.map((p) => [p.id, p]));
  inter.filter((i) => i.date_rdv && i.resultat === 'RDV Fixé' && new Date(i.date_rdv).toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' }) === auj)
    .forEach((i) => { const p = parId.get(i.prospect_id); if (p) ajouter(p, { prio: 0, ico: 'event', urgent: true, titre: `RDV à ${heureFr(i.date_rdv)}`, detail: 'Rendez-vous du jour' }); });
  ps.forEach((p) => {
    if (FINAUX.includes(p.statut)) return;
    if (p.demande_entrante === 'Oui' && p.statut === 'À contacter') ajouter(p, { prio: 1, ico: 'call_received', urgent: true, titre: 'Demande entrante', detail: 'Le commerçant attend un rappel' });
    if (p.echeance_rappel && p.echeance_rappel <= auj) ajouter(p, { prio: 2, ico: 'phone_callback', urgent: true, titre: 'À rappeler', detail: p.echeance_rappel < auj ? `Prévu le ${dateFr(p.echeance_rappel)}` : "Prévu aujourd'hui" });
    if (p.date_relance && p.date_relance <= auj && !['RDV Obtenu', 'Visité'].includes(p.statut)) ajouter(p, { prio: 3, ico: 'replay', relance: true, titre: 'Relance', detail: p.date_relance < auj ? `En retard depuis le ${dateFr(p.date_relance)}` : "Prévue aujourd'hui" });
    if (p.prochaine_action === 'Obtenir les 12 mois de factures') ajouter(p, { prio: 4, ico: 'receipt_long', titre: 'Factures à obtenir', detail: '12 mois de factures pour le service études' });
    if (/^Vérifier que le commerce existe/.test(p.prochaine_action || '')) ajouter(p, { prio: 5, ico: 'fact_check', titre: 'À vérifier', detail: 'Le commerce existe-t-il encore ?' });
  });
  return [...out.values()].sort((a, b) => a.prio - b.prio || (b.p.score || 0) - (a.p.score || 0));
}
const brouillonsPrets = (inter) => inter.filter((i) => i.statut_envoi === 'Brouillon' && i.corps);
const brouillonsEnCours = (inter) => inter.filter((i) => i.statut_envoi === 'Brouillon' && !i.corps);

/* ---------- Navigation ---------- */
const ESPACES = [
  { id: 'journee', href: '#/', ico: 'today', lib: 'Ma journée' },
  { id: 'tournee', href: '#/tournee', ico: 'route', lib: 'Tournée' },
  { id: 'prospects', href: '#/prospects', ico: 'storefront', lib: 'Prospects' },
  { id: 'activite', href: '#/activite', ico: 'insights', lib: 'Activité' },
];
let badgeAFaire = 0;
function dessinerNav(espace) {
  const badge = (e) => e.id === 'journee' && badgeAFaire ? `<span class="badge">${badgeAFaire}</span>` : '';
  $('onglets-in').innerHTML = ESPACES.map((e) => `<a href="${e.href}" class="${e.id === espace ? 'actif' : ''}"${e.id === espace ? ' aria-current="page"' : ''}><span class="ico">${e.ico}</span>${e.lib}${badge(e)}</a>`).join('');
  const sous = { journee: [['#/a-faire', 'checklist', 'À faire'], ['#/brouillons', 'drafts', 'Relire et envoyer']], tournee: [['#/objections', 'forum', 'Assistant objections']], prospects: [['#/nouveau', 'add_business', 'Ajouter un commerce']] };
  let html = ESPACES.map((e) => `<a class="lien ${e.id === espace ? 'actif' : ''}" href="${e.href}"><span class="ico">${e.ico}</span>${e.lib}${badge(e)}</a>`).join('');
  html += '<div class="sep"></div>' + Object.values(sous).flat().map(([h, i, l]) => `<a class="lien" href="${h}"><span class="ico">${i}</span>${l}</a>`).join('');
  if (D.moi?.role === 'Manager') html += `<div class="sep"></div><a class="lien" href="./pilotage.html"><span class="ico">groups</span>Espace manager</a>`;
  $('side-nav').innerHTML = html;
}

const routes = () => [
  [/^\/?$/, 'journee', vueJournee], [/^\/a-faire$/, 'journee', vueAFaire], [/^\/brouillons$/, 'journee', vueBrouillons], [/^\/moi$/, 'journee', vueMoi],
  [/^\/tournee$/, 'tournee', vueTournee], [/^\/objections$/, 'tournee', vueObjections],
  [/^\/prospects$/, 'prospects', vueProspects], [/^\/prospect\/(\d+)$/, 'prospects', vueFiche], [/^\/nouveau$/, 'prospects', vueNouveau],
  [/^\/activite$/, 'activite', vueActivite],
];
const ALIAS = { '/progression': '/activite', '/aujourdhui': '/', '/manager': null };
async function router() {
  let chemin = decodeURIComponent(location.hash.replace(/^#/, '') || '/').split('?')[0];
  if (chemin in ALIAS) { if (ALIAS[chemin] === null) { location.href = './pilotage.html'; return; } location.replace('#' + ALIAS[chemin]); return; }
  const r = routes().find(([re]) => re.test(chemin)) || routes()[0];
  const m = chemin.match(r[0]) || [];
  dessinerNav(r[1]);
  document.querySelectorAll('.voile').forEach((v) => v.remove());
  const main = $('main'); main.onclick = null;
  main.innerHTML = '<div class="chargement">Chargement…</div>';
  window.scrollTo(0, 0);
  try { await r[2](main, m[1]); }
  catch (err) { console.error(err); main.innerHTML = `<div class="vide"><span class="ico">error</span>Écran indisponible : ${esc(err.message || err)}</div>`; }
}
window.addEventListener('hashchange', router);

/* ---------- Feuille (formulaire en surimpression) ---------- */
function feuille(html, onClick) {
  const v = document.createElement('div'); v.className = 'voile';
  v.innerHTML = `<div class="feuille" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(v);
  v.addEventListener('click', (ev) => {
    if (ev.target === v || ev.target.closest('[data-fermer]')) return v.remove();
    const puce = ev.target.closest('.puces button');
    if (puce && !puce.closest('.puces').dataset.libre) {
      const grp = puce.parentElement, deja = puce.classList.contains('actif');
      grp.querySelectorAll('button').forEach((b) => b.classList.remove('actif'));
      if (!(deja && grp.dataset.optionnel)) puce.classList.add('actif');
      v.dispatchEvent(new Event('maj'));
      return;
    }
    onClick && onClick(ev, v);
  });
  return v;
}
const confirmer = (msg) => window.confirm(msg);
const valPuce = (v, id) => v.querySelector(`#${id} button.actif`)?.dataset.v || null;
