/* =====================================================================
   LA CALCULATRICE (2026-12-05), une seule, ouverte de deux endroits :
   - toucher une case de montant (le montant, un « Juste pour », un solde de départ) : une fenêtre par-dessus le formulaire, qui reste tel quel
     dessous (la liste des montants tapés, le pavé); Utiliser inscrit le total comme s'il avait été tapé; Annuler ou toucher à côté ne change rien.
     Le clavier de l'iPad ne paraît jamais pour un montant (la case est en lecture seule); à l'ordinateur, le clavier tape dans la calculatrice;
   - dans l'en-tête : toucher un montant de la page l'additionne au lieu d'ouvrir sa page; la bande du bas donne le total; ✕ ferme.
   Rien ne s'écrit dans la feuille : c'est un calcul de l'appareil.
   ===================================================================== */

/* ----- La fenêtre d'une case de montant ----- */
/* calc : { champ (la case), lignes : [{ s : 1 ou -1, t : le montant tel que tapé, remplacer : le montant déjà inscrit, qu'un chiffre remplace }
   ou { taxe : le montant des taxes }] }; la dernière ligne est celle qu'on tape */
let calc = null;
const valeurLigne = x => x.taxe !== undefined ? x.taxe : x.s * (+lireMontant(x.t) || 0);
const totalCalc = () => auCent(calc.lignes.reduce((s, x) => s + valeurLigne(x), 0));
const ligneTapee = n => ({ s: n < 0 ? -1 : 1, t: Math.abs(n).toFixed(2).replace('.', ',') });
/* La liste gardée dans la case (data-calc) : les montants, et les taxes marquées d'un « t » (« 89 t13.33 4.99 ») */
const ligneGardee = m => m[0] === 't' ? { taxe: +m.slice(1) } : ligneTapee(+m);
const valeurGardee = m => m[0] === 't' ? +m.slice(1) : +m;

/* Les taxes du Québec (2026-12-06) : la TPS (5 %) et la TVQ (9,975 %), en cent-millièmes; chacune arrondie au cent comme sur une facture.
   Le calcul se fait en cents entiers : pas de poussière de virgule qui ferait tomber un demi-cent du mauvais côté */
const TAUX_TAXES = [5000, 9975];
const taxesDe = montant => {
  const cents = Math.round(Math.abs(montant) * 100);
  return Math.sign(montant) * TAUX_TAXES.reduce((s, taux) => s + Math.round(cents * taux / 100000), 0) / 100;
};
const TITRES_CALC = { f_amt: 'Montant', f_solde: 'Solde de départ' };

/* La liste revient telle qu'on l'a laissée si la case a encore son total; sinon le montant inscrit est prêt à être remplacé.
   Une part mise toute seule (ce qui reste de la dépense) n'est pas un calcul : la liste part vide */
function ouvrirCalcul(champ) {
  const v = lireMontant(champ.value), liste = champ.dataset.calc ? champ.dataset.calc.split(' ') : null;
  const part = /^f_z\d$/.test(champ.id), auto = champ.dataset.auto !== undefined && lireMontant(champ.dataset.auto) === v;
  const lignes = liste && v !== '' && auCent(liste.reduce((s, m) => s + valeurGardee(m), 0)) === auCent(v) ? [...liste.map(ligneGardee), { s: 1, t: '' }]
    : v !== '' && !(part && auto) ? [{ ...ligneTapee(v), remplacer: true }] : [{ s: 1, t: '' }];
  calc = { champ, lignes };
  champ.blur();
  const nom = part ? lc('f_q' + champ.id.slice(3)) : '', titre = part ? 'Juste pour ' + (nom && nom !== '+' ? nom : '…') : TITRES_CALC[champ.id] || 'Montant';
  const h2 = trouver('#feuille h2'), nomFiche = trouver('#f_nm') && trouver('#f_nm').value.trim();
  const contexte = [h2 && h2.textContent, lc('f_desc') || nomFiche, part && lc('f_amt')].filter(Boolean).map(securiser).join(' · ');
  const touche = k => `<button class=carre onclick="toucherCalc('${k}')">${k}</button>`, f = trouver('#feuille-calcul');
  f.innerHTML = `<h2>${securiser(titre)}</h2>${contexte ? `<p class="texte-discret contexte">${contexte}</p>` : ''}`
    + `<div class=calcul><div class=ruban id=c_ruban></div><div class=pave-calcul>${['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0'].map(touche).join('')}`
    + `<button class="carre texte-discret" onclick="toucherCalc('&lt;')" aria-label="Effacer">⌫</button>`
    + `<button class="carre signe" onclick="toucherCalc('−')" aria-label="Moins">−</button><button class="carre signe" onclick="toucherCalc('+')" aria-label="Plus">+</button>`
    + `<button class="carre touche-taxes" onclick="toucherCalc('t')">Taxes</button></div></div>`
    + '<div class="boutons espace-haut"><button onclick="annulerCalc()">Annuler</button><button class=bouton-principal onclick="utiliserCalc()">Utiliser</button></div>';
  f.hidden = false;
  f.scrollTop = 0;
  montrerCalc();
}
function cacherCalc() {
  calc = null;
  const f = trouver('#feuille-calcul');
  f.hidden = true;
  f.innerHTML = '';
}

/* La liste : le signe (rien devant le 1er montant positif), chaque montant rangé au format d'ici, celui qu'on tape tel quel, puis le total.
   Une ligne de taxes porte son nom après le signe */
function montrerCalc() {
  const l = calc.lignes, dernier = l.length - 1;
  trouver('#c_ruban').innerHTML = l.map((x, i) => `<p${i === dernier ? ' class=en-cours' : ''}><span><span class=signe>${valeurLigne(x) < 0 || x.s < 0 ? '−' : i ? '+' : ''}</span>`
    + `${x.taxe !== undefined ? ' <small class=nom-taxes>Taxes</small>' : ''}</span>`
    + `<span>${i === dernier ? (x.t ? securiser(x.t) + '&nbsp;$' : '&nbsp;') : argent(Math.abs(valeurLigne(x)))}</span></p>`).join('')
    + `<p class=total><span>Total</span><span>${argent(totalCalc())}</span></p>`;
}

/* + ou − : range le montant tapé et en commence un autre (sur une ligne vide : change son signe).
   ⌫ : efface un chiffre; sur une ligne vide, ramène le montant d'avant pour le corriger (ou enlève la ligne des taxes). Au plus 2 chiffres après la virgule.
   Taxes : ajoute les taxes de ce qui est au-dessus, depuis la dernière ligne de taxes (le montant qu'on tape compris); rien à taxer : rien ne change.
   Le montant déjà inscrit : un chiffre ou la virgule le remplace, + ou − lui ajoute un montant, Taxes le taxe, ⌫ le corrige */
function toucherCalc(k) {
  if (!calc) return;
  const l = calc.lignes, x = l[l.length - 1], remplacer = x.remplacer;
  delete x.remplacer;
  if (k === '+' || k === '−') {
    const s = k === '+' ? 1 : -1;
    if (x.t === '') x.s = s;
    else l.push({ s, t: '' });
  } else if (k === 't') {
    const debut = l.map(y => y.taxe !== undefined).lastIndexOf(true) + 1, taxes = taxesDe(auCent(l.slice(debut).reduce((s, y) => s + valeurLigne(y), 0)));
    if (!taxes) return montrerCalc();
    if (x.t === '') l.pop();
    l.push({ taxe: taxes }, { s: 1, t: '' });
  } else if (k === '<') {
    if (x.t) x.t = x.t.slice(0, -1);
    else if (l.length > 1 && l[l.length - 2].taxe !== undefined) { l.splice(l.length - 2, 1); x.s = 1; }
    else if (l.length > 1) l.pop();
    else x.s = 1;
  } else {
    if (remplacer) Object.assign(x, { s: 1, t: '' });
    const [entier, decimales] = x.t.split(',');
    if (k === ',') {
      if (decimales === undefined) x.t = (x.t || '0') + ',';
    } else if (decimales !== undefined ? decimales.length < 2 : entier.length < 7) x.t = x.t === '0' ? k : x.t + k;
  }
  montrerCalc();
}

/* Revenir au formulaire, tel qu'il était (Annuler, toucher à côté) ou avec le total dans la case, comme tapé à la main (Utiliser) :
   les parts qui suivent le montant, la part commune et la phrase d'un paiement se refont comme quand on tape */
const annulerCalc = () => cacherCalc();
function utiliserCalc() {
  if (!calc) return;
  const champ = calc.champ, total = totalCalc(), garde = calc.lignes.filter(x => x.t !== '' && valeurLigne(x)).map(x => (x.taxe !== undefined ? 't' : '') + valeurLigne(x));
  cacherCalc();
  champ.value = garde.length ? argent(total) : '';
  delete champ.dataset.auto;
  if (garde.length > 1) champ.dataset.calc = garde.join(' ');
  else delete champ.dataset.calc;
  formaterMontant(champ);
  champ.dispatchEvent(new Event('input'));
}

/* Toucher à côté de la fenêtre : la calculatrice revient au formulaire; toute autre fenêtre se ferme, comme avant */
function toucherACote() {
  if (calc) return annulerCalc();
  fermerFenetre();
}

/* Toucher une case de montant ouvre la calculatrice (une case grisée, d'une écriture qui ne se modifie plus, ne répond pas) */
trouver('#feuille').addEventListener('click', ev => {
  const champ = ev.target.closest('input[inputmode=decimal]');
  if (champ && !champ.disabled) ouvrirCalcul(champ);
});
/* À l'ordinateur : les chiffres, la virgule (ou le point), + et −, T pour les taxes, l'effacement; Entrée = Utiliser, Échap = Annuler */
document.addEventListener('keydown', ev => {
  if (!calc) return;
  const k = { '.': ',', '-': '−', Backspace: '<', T: 't' }[ev.key] || ev.key;
  if (/^[0-9,+−<t]$/.test(k)) toucherCalc(k);
  else if (ev.key === 'Enter') utiliserCalc();
  else if (ev.key === 'Escape') annulerCalc();
  else return;
  ev.preventDefault();
});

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
