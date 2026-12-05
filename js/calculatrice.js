/* =====================================================================
   LA CALCULATRICE (2026-12-05), une seule, ouverte de deux endroits :
   - à côté d'une part « Juste pour » : une fenêtre par-dessus le formulaire (la liste des montants tapés, le pavé);
     Utiliser met le total dans la part, comme tapé à la main; Annuler ou toucher à côté ne change rien;
   - dans l'en-tête : toucher un montant de la page l'additionne au lieu d'ouvrir sa page; la bande du bas donne le total; ✕ ferme.
   Rien ne s'écrit dans la feuille : c'est un calcul de l'appareil, oublié en fermant.
   ===================================================================== */

/* L'icône vit dans l'en-tête (index.html); les parts du formulaire la reprennent */
const iconeCalcul = () => trouver('#bouton-calcul svg').outerHTML;

/* ----- La fenêtre d'une part « Juste pour » ----- */
/* calc : { i (la part), o (le formulaire tel qu'il était), lignes : [{ s : 1 ou -1, t : le montant tel que tapé }] }; la dernière ligne est celle qu'on tape */
let calc = null;
const valeurLigne = x => x.s * (+lireMontant(x.t) || 0);
const totalCalc = () => auCent(calc.lignes.reduce((s, x) => s + valeurLigne(x), 0));
const ligneTapee = n => ({ s: n < 0 ? -1 : 1, t: Math.abs(n).toFixed(2).replace('.', ',') });

/* La liste revient telle qu'on l'a laissée si la part a encore son total; sinon elle part du montant tapé à la main dans la part.
   Un montant mis tout seul (ce qui reste de la dépense) n'est pas un calcul : la liste part vide */
function ouvrirCalculPart(i) {
  const o = lireEtat(), p = o.pj && o.pj[i];
  if (!p || !p[0]) return;
  const garde = p[3] && p[1] !== '' && auCent(p[3].reduce((s, n) => s + n, 0)) === auCent(p[1]) ? p[3] : p[1] !== '' && !p[2] ? [p[1]] : [];
  const lignes = garde.map(ligneTapee);
  lignes.push({ s: 1, t: '' });
  calc = { i, o, lignes };
  const contexte = [o.desc, o.amt !== '' ? argent(o.amt) : ''].filter(Boolean).map(securiser).join(' · ');
  const touche = k => `<button class=carre onclick="toucherCalc('${k}')">${k}</button>`;
  ouvrirFenetre(`<h2>Juste pour ${securiser(p[0])}</h2>${contexte ? `<p class="texte-discret contexte">${contexte}</p>` : ''}`
    + `<div class=calcul><div class=ruban id=c_ruban></div><div class=pave-calcul>${['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0'].map(touche).join('')}`
    + `<button class="carre texte-discret" onclick="toucherCalc('&lt;')" aria-label="Effacer">⌫</button>`
    + `<button class="carre signe" onclick="toucherCalc('−')" aria-label="Moins">−</button><button class="carre signe" onclick="toucherCalc('+')" aria-label="Plus">+</button></div></div>`
    + '<div class="boutons espace-haut"><button onclick="annulerCalc()">Annuler</button><button class=bouton-principal onclick="utiliserCalc()">Utiliser</button></div>');
  montrerCalc();
}

/* La liste : le signe (rien devant le 1er montant positif), chaque montant rangé au format d'ici, celui qu'on tape tel quel, puis le total */
function montrerCalc() {
  const l = calc.lignes, dernier = l.length - 1;
  trouver('#c_ruban').innerHTML = l.map((x, i) => `<p${i === dernier ? ' class=en-cours' : ''}><span class=signe>${x.s < 0 ? '−' : i ? '+' : ''}</span>`
    + `<span>${i === dernier ? (x.t ? securiser(x.t) + '&nbsp;$' : '&nbsp;') : argent(Math.abs(valeurLigne(x)))}</span></p>`).join('')
    + `<p class=total><span>Total</span><span>${argent(totalCalc())}</span></p>`;
}

/* + ou − : range le montant tapé et en commence un autre (sur une ligne vide : change son signe).
   ⌫ : efface un chiffre; sur une ligne vide, ramène le montant d'avant pour le corriger. Au plus 2 chiffres après la virgule */
function toucherCalc(k) {
  if (!calc || !trouver('#c_ruban')) return;
  const l = calc.lignes, x = l[l.length - 1];
  if (k === '+' || k === '−') {
    const s = k === '+' ? 1 : -1;
    if (x.t === '') x.s = s;
    else l.push({ s, t: '' });
  } else if (k === '<') {
    if (x.t) x.t = x.t.slice(0, -1);
    else if (l.length > 1) l.pop();
    else x.s = 1;
  } else if (k === ',') {
    if (!x.t.includes(',')) x.t = (x.t || '0') + ',';
  } else {
    const [entier, decimales] = x.t.split(',');
    if (decimales !== undefined ? decimales.length >= 2 : entier.length >= 7) return;
    x.t = x.t === '0' ? k : x.t + k;
  }
  montrerCalc();
}

/* Revenir au formulaire, tel qu'il était (Annuler, toucher à côté) ou avec le total dans la part (Utiliser) */
function annulerCalc() {
  if (!calc) return;
  const o = calc.o;
  calc = null;
  rouvrir(o);
}
function utiliserCalc() {
  if (!calc) return;
  const { o, i } = calc, total = totalCalc(), garde = calc.lignes.filter(x => x.t !== '' && valeurLigne(x)).map(valeurLigne);
  calc = null;
  o.pj[i] = [o.pj[i][0], total || '', false, ...(garde.length ? [garde] : [])];
  rouvrir(o);
}

/* Toucher à côté de la fenêtre : la calculatrice revient au formulaire; toute autre fenêtre se ferme, comme avant */
function toucherACote() {
  if (calc) return annulerCalc();
  fermerFenetre();
}

/* ----- La calculatrice de l'en-tête ----- */
/* calcul : null (fermée) ou la liste des montants touchés [{ k (sa clé), nom, v }] */
let calcul = null;
/* Ce qu'on peut toucher : une carte ou une rangée qui porte un seul montant (un <b> en dollars). Une carte qui en porte plusieurs (un tiers)
   laisse toucher ses rangées, et son nom l'ouvre comme d'habitude. Le titre de son bloc précède son nom (« une personne · Perso », « un tiers · Doit à une personne ») */
const MONTANTS = '.colonnes p, .carte p, .cartes>.carte, .carte.grande, .gros-chiffre, .tuile, .carte-categorie, .ligne-depense, .rangee-tiers, .annees>div';
const texteSeul = x => [...x.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').replace(/\s+/g, ' ').trim();

function montantDe(item) {
  const b = [...item.querySelectorAll('b')].filter(x => x.closest(MONTANTS) === item && /\$/.test(texteSeul(x)) && lireMontant(texteSeul(x)) !== '');
  if (b.length !== 1) return null;
  const v = lireMontant(texteSeul(b[0])), titre = item.parentElement.closest('.colonnes>div, .carte'), h3 = titre && titre.querySelector(':scope>h3');
  const propre = item.matches('.ligne-depense') ? item.querySelector(':scope>div:not(.case-date)>b').textContent
    : item.matches('.rangee-tiers') ? texteSeul(item.querySelector('.quoi'))
    : item.matches('.tuile') ? texteSeul(item.querySelector('div'))
    : item.matches('.carte-categorie') ? item.querySelector('.categorie-nom span').textContent
    : item.querySelector(':scope>small') ? item.querySelector(':scope>small').textContent : texteSeul(item);
  const nom = [h3 && h3.textContent, propre].filter(Boolean).join(' · ') || 'Montant';
  return { k: vue + '|' + (item.dataset.id || nom) + '|' + v, nom, v };
}

function basculerCalcul() {
  calcul = calcul ? null : [];
  trouver('#bouton-calcul').classList.toggle('bouton-principal', !!calcul);
  document.body.classList.toggle('en-calcul', !!calcul);
  marquerCalcul();
}

/* Après chaque dessin de la page : les montants déjà touchés se rallument; puis la bande */
function marquerCalcul() {
  const cles = new Set((calcul || []).map(x => x.k));
  document.querySelectorAll('#contenu .dans-calcul').forEach(x => x.classList.remove('dans-calcul'));
  if (calcul && calcul.length) document.querySelectorAll('#contenu :is(' + MONTANTS + ')').forEach(item => {
    const m = montantDe(item);
    if (m && cles.has(m.k)) item.classList.add('dans-calcul');
  });
  majBandeCalcul();
}

function majBandeCalcul() {
  const bande = trouver('#calcul');
  bande.classList.toggle('ouvert', !!calcul);
  if (!calcul) return void (bande.innerHTML = '');
  const signe = (x, i) => x.v < 0 ? (i ? ' − ' : '− ') : i ? ' + ' : '';
  const detail = calcul.length ? calcul.map((x, i) => signe(x, i) + securiser(x.nom) + ' ' + argent(Math.abs(x.v))).join('') : 'Touche les montants à additionner.';
  bande.innerHTML = `<div><small>${detail}</small><b>${argent(calcul.reduce((s, x) => s + x.v, 0))}</b></div>`
    + '<button class=carre onclick="basculerCalcul()" aria-label="Fermer la calculatrice">✕</button>';
}

/* Toucher un montant pendant que la calculatrice est ouverte : il s'ajoute (ou s'enlève), et rien d'autre ne se passe.
   Le reste (les choix en haut, les boutons, la barre du bas, un nom de tiers) fonctionne comme d'habitude */
trouver('#contenu').addEventListener('click', ev => {
  if (!calcul) return;
  const item = ev.target.closest(MONTANTS), m = item && !ev.target.closest('button, select, input') && trouver('#contenu').contains(item) && montantDe(item);
  if (!m) return;
  ev.stopPropagation();
  ev.preventDefault();
  const i = calcul.findIndex(x => x.k === m.k);
  if (i >= 0) calcul.splice(i, 1);
  else calcul.push(m);
  item.classList.toggle('dans-calcul', i < 0);
  majBandeCalcul();
}, true);
