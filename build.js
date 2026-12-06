#!/usr/bin/env node
// ============================================================
// MODULIMO — build.js : génération des pages FR / EN / ES
// ============================================================
// Les pages sources (src/**/index.html) contiennent les trois
// langues via <span data-lang="fr|en|es|zh"> (et quelques <div>).
// Ce script génère, sans dépendance externe :
//   /            → français (langue principale)
//   /en/…        → anglais
//   /es/…        → espagnol
// avec lang, canonical, hreflang croisés, sélecteur de langue
// par URL, sitemap.xml et robots.txt.
//
// Usage :  node build.js
// ============================================================

'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SITE = 'https://www.modulimo.com';
const LANGS = ['fr', 'en', 'es', 'zh'];
const HREFLANG = { fr: 'fr-CA', en: 'en', es: 'es', zh: 'zh-Hans' };
// Alternance pour les expressions regulieres ci-dessous : construite a
// partir de LANGS, pour qu'une langue ajoutee n'oblige pas a retrouver
// trois motifs eparpilles dans le fichier.
const ALT = LANGS.join('|');
const ALT_TRAD = LANGS.filter((l) => l !== 'fr').join('|');

// Pages générées. `route` est le chemin public FR (préfixé /en/ ou /es/
// pour les autres langues). `routes`, facultatif, donne un chemin propre à
// une langue (ex. /en/building-automation/) ; une langue absente reprend
// `route`. title/desc remplacent <title> et la meta description par langue.
const PAGES = [
  {
    src: 'src/index.html', route: '',
    title: {
      fr: 'MODULIMO — Habitat et mobilité écologique',
      en: 'MODULIMO — Housing and ecological mobility',
      es: 'MODULIMO — Hábitat y movilidad ecológica',
      zh: 'MODULIMO — 生态住宅与出行',
    },
    desc: {
      fr: "MODULIMO structure un écosystème résidentiel intégré combinant logement familial, mobilité, services et logiciel. Projet Pointe Est à Montréal.",
      en: "MODULIMO builds an integrated residential ecosystem combining family housing, mobility, services and software. Pointe Est project in Montreal.",
      es: "MODULIMO estructura un ecosistema residencial integrado que combina vivienda familiar, movilidad, servicios y software. Proyecto Pointe Est en Montreal.",
      zh: "MODULIMO 构建一体化住宅生态系统，融合家庭住宅、出行、服务与软件。蒙特利尔 Pointe Est 项目。",
    },
  },
  {
    src: 'src/mobilite/index.html', route: 'mobilite/',
    title: {
      fr: 'Mobilité inter-modale, TOD et MaaS — Modulimo',
      en: 'Inter-modal mobility, TOD and MaaS — Modulimo',
      es: 'Movilidad intermodal, TOD y MaaS — Modulimo',
      zh: '多式联运出行、TOD 与 MaaS — Modulimo',
    },
    desc: {
      fr: "Mobilité partagée, vélomobile et accès direct au transport en commun, réunis dans une seule offre (MaaS) via CoHabitat — la mobilité fait partie du milieu de vie Modulimo.",
      en: "Shared mobility, velomobile and direct access to public transit, brought together in a single offer (MaaS) through CoHabitat — mobility is part of the Modulimo living environment.",
      es: "Movilidad compartida, velomóvil y acceso directo al transporte público, reunidos en una sola oferta (MaaS) mediante CoHabitat — la movilidad forma parte del entorno de vida Modulimo.",
      zh: "共享出行、卧式篷车与公共交通直达，通过 CoHabitat 汇合为同一项服务（MaaS）— 出行是 Modulimo 生活环境的组成部分。",
    },
  },
  {
    src: 'src/immotique/index.html', route: 'immotique/',
    routes: { en: 'building-automation/', es: 'inmotica/' },
    // Ancien chemin de la page : une page de redirection y est générée
    // dans chaque langue (voir pageRedirection).
    anciennes: ['securite/'],
    title: {
      fr: 'Immotique — Énergie, confort et sécurité | Modulimo',
      en: 'Building automation — Energy, comfort and security | Modulimo',
      es: 'Inmótica — Energía, confort y seguridad | Modulimo',
      zh: '楼宇自动化 — 能源、舒适与安全 | Modulimo',
    },
    desc: {
      fr: "Chaque immeuble Modulimo gère lui-même son énergie, sa chaleur, son réseau et ses services, et reste fonctionnel sans internet ni électricité du réseau. Schéma interactif.",
      en: "Each Modulimo building manages its own energy, heat, network and services, and keeps running without internet or grid power. Interactive diagram.",
      es: "Cada edificio Modulimo gestiona por sí mismo su energía, su calor, su red y sus servicios, y sigue funcionando sin internet ni electricidad de la red. Esquema interactivo.",
      zh: "每栋 Modulimo 楼宇自行管理能源、热量、网络与服务，即使没有互联网或电网供电也能继续运行。交互式示意图。",
    },
  },
  {
    src: 'src/projets/index.html', route: 'projets/',
    title: {
      fr: 'Projets — MODULIMO',
      en: 'Projects — MODULIMO',
      es: 'Proyectos — MODULIMO',
      zh: '项目 — MODULIMO',
    },
    desc: {
      fr: "Les projets immobiliers Modulimo — Pointe Est et futurs déploiements du modèle résidentiel intégré.",
      en: "Modulimo real estate projects — Pointe Est and future deployments of the integrated residential model.",
      es: "Los proyectos inmobiliarios Modulimo — Pointe Est y futuros despliegues del modelo residencial integrado.",
      zh: "Modulimo 的房地产项目 — Pointe Est 及一体化住宅模式的后续部署。",
    },
  },
  {
    src: 'src/projets/pointe-est/index.html', route: 'projets/pointe-est/',
    title: {
      fr: 'Pointe Est — Projets MODULIMO',
      en: 'Pointe Est — MODULIMO Projects',
      es: 'Pointe Est — Proyectos MODULIMO',
      zh: 'Pointe Est — MODULIMO 项目',
    },
    desc: {
      fr: "Pointe Est — premier projet immobilier Modulimo à Pointe-aux-Trembles, Montréal. 5 logements multigénérationnels, construction industrialisée performante, démarche PPCMOI en cours.",
      en: "Pointe Est — first Modulimo real estate project in Pointe-aux-Trembles, Montreal. 5 multigenerational homes, high-performance industrialized construction, PPCMOI process underway.",
      es: "Pointe Est — primer proyecto inmobiliario Modulimo en Pointe-aux-Trembles, Montreal. 5 viviendas multigeneracionales, construcción industrializada de alto rendimiento, trámite PPCMOI en curso.",
      zh: "Pointe Est — Modulimo 在蒙特利尔 Pointe-aux-Trembles 的首个房地产项目。5 套多代同堂住宅，高性能工业化建造，PPCMOI 审批程序进行中。",
    },
  },
  {
    src: 'src/cohabitat/index.html', route: 'cohabitat/',
    image: '/images/cohabitat/apercu-partage.jpg',
    title: {
      fr: "CoHabitat — L'application de votre immeuble | Modulimo",
      en: 'CoHabitat — The app for your building | Modulimo',
      es: 'CoHabitat — La aplicación de su edificio | Modulimo',
      zh: 'CoHabitat — 您的楼宇专属应用 | Modulimo',
    },
    desc: {
      fr: "CoHabitat, l'application de votre immeuble : espaces communs, auto-partage, serre et babillard pour vos locataires, sans abonnement pour eux. Conforme à la Loi 25. Démo gratuite.",
      en: 'CoHabitat, the app for your building: shared spaces, car sharing, greenhouse and bulletin board for your tenants, with no subscription for them. Quebec Law 25 compliant. Free demo.',
      es: 'CoHabitat, la aplicación de su edificio: espacios comunes, vehículos compartidos, invernadero y tablón de anuncios para sus inquilinos, sin suscripción para ellos. Conforme a la Ley 25 de Quebec. Demo gratuita.',
      zh: 'CoHabitat，您的楼宇专属应用：为租户提供公共空间、共享汽车、温室与公告栏，租户无需订阅。符合魁北克第 25 号法案。免费演示。',
    },
  },
  {
    src: 'src/confidentialite/index.html', route: 'confidentialite/',
    title: {
      fr: 'Politique de confidentialité — Modulimo',
      en: 'Privacy Policy — Modulimo',
      es: 'Política de privacidad — Modulimo',
      zh: '隐私政策 — Modulimo',
    },
    desc: {
      fr: "Politique de confidentialité de Modulimo inc. — renseignements personnels recueillis, finalités, témoins, droits d'accès et de rectification (Loi 25).",
      en: "Modulimo inc. privacy policy — personal information collected, purposes, cookies, access and rectification rights (Quebec Law 25).",
      es: "Política de privacidad de Modulimo inc. — información personal recopilada, finalidades, cookies, derechos de acceso y rectificación (Ley 25 de Quebec).",
      zh: "Modulimo inc. 隐私政策 — 收集的个人信息、使用目的、Cookie、查阅与更正权（魁北克第 25 号法案）。",
    },
  },
  {
    src: 'src/produits/index.html', route: 'produits/', protege: true,
    title: {
      fr: 'MODULIMO | Produits',
      en: 'MODULIMO | Products',
      es: 'MODULIMO | Productos',
      zh: 'MODULIMO | 产品',
    },
    desc: {
      fr: "MODULIMO structure un écosystème intégré combinant habitation familiale, mobilité, services, infrastructure logicielle, construction industrialisée et innovation avancée.",
      en: "MODULIMO builds an integrated ecosystem combining family housing, mobility, services, software infrastructure, industrialized construction and advanced innovation.",
      es: "MODULIMO estructura un ecosistema integrado que combina vivienda familiar, movilidad, servicios, infraestructura de software, construcción industrializada e innovación avanzada.",
      zh: "MODULIMO 构建一体化生态系统，融合家庭住宅、出行、服务、软件基础设施、工业化建造与前沿创新。",
    },
  },
];

// Slugs internes réécrits avec préfixe de langue (le reste — /postuler,
// /images, /js, ancres, externes — ne change pas).
const ROUTE_SLUGS = ['mobilite', 'immotique', 'projets/pointe-est', 'projets', 'produits', 'confidentialite', 'cohabitat'];

// Chemin public d'une page dans une langue, de la racine du site :
// « / », « /en/mobilite/ », « /en/building-automation/ »…
function chemin(page, lang) {
  const route = (page.routes && page.routes[lang]) || page.route;
  return (lang === 'fr' ? '' : '/' + lang) + '/' + route;
}

// Slug FR (tel qu'écrit dans les liens des sources) → slug de la langue.
function slugLocal(slug, lang) {
  const page = PAGES.find((p) => p.route === slug + '/');
  const route = page && page.routes && page.routes[lang];
  return route ? route.replace(/\/$/, '') : slug;
}

// ------------------------------------------------------------
// Extraction d'une langue. Les éléments data-lang consécutifs
// (séparés par des blancs) forment une « grappe » : on garde
// l'élément de la langue cible s'il existe, sinon celui en
// français (fallback — certaines pages n'ont pas 100 % de
// couverture EN/ES). L'attribut data-lang est retiré, le
// contenu est traité récursivement (grappes imbriquées).
// ------------------------------------------------------------
const LANG_OPEN_RE = new RegExp('^<(span|div)((?:[^>"]|"[^"]*")*?)\\sdata-lang="(' + ALT + ')"((?:[^>"]|"[^"]*")*?)>');

// Localise l'élément data-lang à partir de `from` (qui doit pointer sur
// son '<'), retourne { tag, attrs, lang, inner, end } ou null.
function readLangEl(html, from) {
  const m = LANG_OPEN_RE.exec(html.slice(from));
  if (!m) return null;
  const tag = m[1];
  const innerStart = from + m[0].length;
  let depth = 1;
  let i = innerStart;
  for (;;) {
    const nextOpen = html.indexOf('<' + tag, i);
    const nextClose = html.indexOf('</' + tag + '>', i);
    if (nextClose === -1) throw new Error(`Balise <${tag} data-lang> non fermée près de : ${html.slice(from, from + 120)}`);
    if (nextOpen !== -1 && nextOpen < nextClose) {
      depth += 1;
      i = nextOpen + tag.length + 1;
    } else {
      depth -= 1;
      if (depth === 0) {
        return {
          tag,
          attrs: (m[2] + m[4]).replace(/\s+/g, ' ').trimEnd(),
          lang: m[3],
          inner: html.slice(innerStart, nextClose),
          end: nextClose + tag.length + 3,
        };
      }
      i = nextClose + tag.length + 3;
    }
  }
}

function extractLang(html, lang) {
  let out = '';
  let pos = 0;
  for (;;) {
    const idx = html.slice(pos).search(new RegExp('<(?:span|div)(?:[^>"]|"[^"]*")*?\\sdata-lang="(?:' + ALT + ')"'));
    if (idx === -1) { out += html.slice(pos); break; }
    const start = pos + idx;
    out += html.slice(pos, start);

    // lire la grappe : éléments data-lang consécutifs (blancs entre eux)
    const cluster = [];
    let cur = start;
    for (;;) {
      const el = readLangEl(html, cur);
      if (!el) break;
      cluster.push(el);
      const ws = /^\s*/.exec(html.slice(el.end))[0];
      const next = el.end + ws.length;
      if (LANG_OPEN_RE.test(html.slice(next))) cur = next;
      else break;
    }
    const last = cluster[cluster.length - 1];
    const chosen = cluster.find((e) => e.lang === lang) || cluster.find((e) => e.lang === 'fr') || cluster[0];
    out += `<${chosen.tag}${chosen.attrs}>` + extractLang(chosen.inner, lang) + `</${chosen.tag}>`;
    pos = last.end;
  }
  return out;
}

// alt multilingues : data-alt-en / data-alt-es / data-alt-zh remplacent alt
// selon la langue cible, puis les attributs data-alt-* sont retirés partout.
//
// Le traitement se fait balise par balise. L'ancien motif partait de alt="…"
// et s'arrêtait au premier data-alt-* rencontré : les sources listant en, es
// puis zh, seul l'anglais était jamais appliqué, et les pages espagnoles
// servaient donc l'alternative française.
function applyAlts(html, lang) {
  if (lang !== 'fr') {
    html = html.replace(/<img\s(?:[^<>"]|"[^"]*")*?>/g, (balise) => {
      const m = new RegExp('\\sdata-alt-' + lang + '="([^"]*)"').exec(balise);
      if (!m) return balise;
      return balise.replace(/\salt="[^"]*"/, ' alt="' + m[1] + '"');
    });
  }
  return html.replace(new RegExp('\\sdata-alt-(?:' + ALT_TRAD + ')="[^"]*"', 'g'), '');
}

// Liens internes : préfixe /en/ ou /es/ + barre oblique finale.
function rewriteLinks(html, lang) {
  const prefix = lang === 'fr' ? '' : '/' + lang;
  const slugAlt = ROUTE_SLUGS.join('|');
  // href="/slug", href="/slug/", href="/slug#ancre"
  html = html.replace(new RegExp(`href="/(${slugAlt})(/?)(#[^"]*)?"`, 'g'),
    (full, slug, slash, anchor) => `href="${prefix}/${slugLocal(slug, lang)}/${anchor || ''}"`);
  // accueil : href="/" (pas /images, /js, /postuler…)
  html = html.replace(/href="\/"/g, `href="${prefix || ''}/"`);
  return html;
}

// Chemins d'actifs relatifs → absolus (les pages /en/ et /es/ ont une
// profondeur différente des sources).
function absolutizeAssets(html) {
  return html.replace(/(src|href|data-lightbox)="(?:\.\.\/)*((?:images|js)\/[^"]+)"/g, '$1="/$2"');
}

// Drapeaux du sélecteur de langue, identiques à ceux de CoHabitat et du
// kiosque Machine Lunch.
//
// Ils sont dessinés plutôt qu'écrits en emoji, pour deux raisons. Le
// Québec n'a pas d'emoji : Unicode ne code que les pays (ISO 3166-1), les
// seules subdivisions codées étant l'Écosse, le pays de Galles et
// l'Angleterre. Et les emojis drapeaux ne sont pas rendus partout —
// Chrome sous Windows n'embarque aucune police qui les dessine et retombe
// sur les deux lettres de l'indicateur régional, si bien que « 🇺🇸 EN » se
// lit « US EN ». Dessinés, les trois s'affichent partout.
const DRAPEAU_QUEBEC = (() => {
  const lis = (x, y) => `<g transform="translate(${x},${y})" fill="#fff">`
    + '<path d="M0,-2.3 C1,-1.2 1,-0.2 0,0.6 C-1,-0.2 -1,-1.2 0,-2.3 Z"/>'
    + '<path d="M-2.1,-0.5 C-1.3,-1.3 -0.6,-0.9 -0.4,0.2 C-1.2,0.6 -1.9,0.3 -2.1,-0.5 Z"/>'
    + '<path d="M2.1,-0.5 C1.3,-1.3 0.6,-0.9 0.4,0.2 C1.2,0.6 1.9,0.3 2.1,-0.5 Z"/>'
    + '<rect x="-1.6" y="0.6" width="3.2" height="0.7"/>'
    + '<rect x="-0.5" y="1.3" width="1" height="1.4"/></g>';
  return '<svg viewBox="0 0 24 16" width="16" height="11" aria-hidden="true"'
    + ' style="display:block;border-radius:2px;flex-shrink:0;">'
    + '<rect width="24" height="16" fill="#095797"/>'
    + lis(5.6, 3.6) + lis(18.4, 3.6) + lis(5.6, 12.4) + lis(18.4, 12.4)
    + '<rect x="10.4" y="0" width="3.2" height="16" fill="#fff"/>'
    + '<rect x="0" y="6.4" width="24" height="3.2" fill="#fff"/>'
    + '</svg>';
})();

// Les 50 étoiles ne tiennent pas à 16 px de large : six points suffisent à
// signer le canton.
const DRAPEAU_USA = (() => {
  let bandes = '';
  for (let i = 0; i < 7; i++) {
    bandes += `<rect x="0" y="${(i * 2.4615).toFixed(2)}" width="24" height="1.2308" fill="#b22234"/>`;
  }
  let etoiles = '';
  for (const x of [3.2, 6.4]) {
    for (const y of [2.2, 4.4, 6.6]) {
      etoiles += `<circle cx="${x}" cy="${y}" r="0.55" fill="#fff"/>`;
    }
  }
  return '<svg viewBox="0 0 24 16" width="16" height="11" aria-hidden="true"'
    + ' style="display:block;border-radius:2px;flex-shrink:0;">'
    + '<rect width="24" height="16" fill="#fff"/>' + bandes
    + '<rect width="9.6" height="8.62" fill="#3c3b6e"/>' + etoiles
    + '</svg>';
})();

// Sans son emblème central, le drapeau mexicain est celui de l'Italie :
// mêmes trois bandes verte, blanche et rouge. La tache sombre au centre
// n'est pas lisible comme un aigle à cette taille, mais elle suffit à
// lever la confusion.
const DRAPEAU_MEXIQUE = '<svg viewBox="0 0 24 16" width="16" height="11"'
  + ' aria-hidden="true" style="display:block;border-radius:2px;flex-shrink:0;">'
  + '<rect width="8" height="16" fill="#006847"/>'
  + '<rect x="8" width="8" height="16" fill="#fff"/>'
  + '<rect x="16" width="8" height="16" fill="#ce1126"/>'
  + '<ellipse cx="12" cy="7.4" rx="1.7" ry="2" fill="#7a5230"/>'
  + '<path d="M9.9,9.4 A2.7,2.7 0 0 0 14.1,9.4" fill="none" stroke="#006847"'
  + ' stroke-width="0.8" stroke-linecap="round"/>'
  + '</svg>';

// La grande étoile est dessinée, les quatre petites sont des points : à
// 16 px de large, une étoile à cinq branches de moins d'un pixel de rayon
// n'est plus qu'une tache, alors que leur arc reste reconnaissable.
const DRAPEAU_CHINE = (() => {
  const etoile = (cx, cy, r) => {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const rayon = (i % 2) ? r * 0.382 : r;
      const a = -Math.PI / 2 + i * Math.PI / 5;
      pts.push((cx + rayon * Math.cos(a)).toFixed(2) + ',' + (cy + rayon * Math.sin(a)).toFixed(2));
    }
    return `<polygon points="${pts.join(' ')}" fill="#ffde00"/>`;
  };
  const petites = [[8, 1.6], [9.6, 3.2], [9.6, 5.6], [8, 7.2]]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0.6" fill="#ffde00"/>`).join('');
  return '<svg viewBox="0 0 24 16" width="16" height="11" aria-hidden="true"'
    + ' style="display:block;border-radius:2px;flex-shrink:0;">'
    + '<rect width="24" height="16" fill="#de2910"/>'
    + etoile(4, 4, 2.4) + petites
    + '</svg>';
})();

const DRAPEAUX = { fr: DRAPEAU_QUEBEC, en: DRAPEAU_USA, es: DRAPEAU_MEXIQUE, zh: DRAPEAU_CHINE };

// Le nom de chaque langue dans sa propre langue : un hispanophone reconnaît
// « Español » sans savoir que le site appelle sa langue « ES ».
const NOMS = { fr: 'Français', en: 'English', es: 'Español', zh: '中文' };

const ARIA = {
  ouvrir: { fr: 'Choisir la langue', en: 'Choose language', es: 'Elegir idioma', zh: '选择语言' },
  aller:  { fr: 'Afficher en français', en: 'Display in English', es: 'Mostrar en español', zh: '显示中文' },
};

// Avis de traduction, ajouté au pied des versions traduites seulement : la
// version française fait foi, les autres sont fournies à titre informatif.
// Rien à ajouter sur la version française, qui est l'originale.
const AVIS = {
  en: 'This page is a translation provided for information only. It carries no promise, commitment or guarantee, and may be updated without notice. Should any discrepancy arise, the French version prevails in all respects.',
  es: 'Esta página es una traducción facilitada únicamente a título informativo. No constituye promesa, compromiso ni garantía alguna, y puede modificarse sin previo aviso. En caso de discrepancia, la versión francesa prevalece en todos sus términos.',
  zh: '本页面为仅供参考的译文，不构成任何承诺、约定或保证，并可能随时更新，恕不另行通知。如与法文版本有任何出入，一概以法文版本为准。',
};

function avisTraduction(lang) {
  if (!AVIS[lang]) return '';
  return `<p class="avis-traduction" lang="${lang}">${AVIS[lang]}</p>`;
}

// Sélecteur de langue : un menu déroulant, liens vers l'URL équivalente.
//
// Bâti sur <details> plutôt que sur du JavaScript. Le site est statique et
// n'a pas de script commun à toutes les pages ; <details> ouvre et ferme
// tout seul, se pilote au clavier sans qu'on écrive quoi que ce soit, et
// survit à un JavaScript désactivé. Le menu ne se referme pas au clic
// ailleurs — mais chacune de ses entrées est un lien qui change de page, et
// la question ne se pose donc jamais.
//
// Ajouter une langue, c'est l'ajouter à LANGS, HREFLANG, NOMS, DRAPEAUX et
// aux deux libellés d'ARIA. Le menu suit tout seul.
function langSwitcher(page, lang) {
  const items = LANGS.map((l) => {
    const url = chemin(page, l);
    const active = l === lang ? ' active' : '';
    return `<a class="lang-item${active}" href="${url}" lang="${l}" hreflang="${HREFLANG[l]}" aria-label="${ARIA.aller[l]}">${DRAPEAUX[l]}<span>${NOMS[l]}</span></a>`;
  }).join('\n            ');
  return `<details class="lang-switch">
          <summary class="lang-btn" aria-label="${ARIA.ouvrir[lang]}">${DRAPEAUX[lang]}<span>${lang.toUpperCase()}</span><span class="lang-caret">&#9662;</span></summary>
          <div class="lang-menu">
            ${items}
          </div>
        </details>`;
}

function headLinks(page, lang) {
  const urlFor = (l) => SITE + chemin(page, l);
  return [
    `<link rel="canonical" href="${urlFor(lang)}" />`,
    ...LANGS.map((l) => `<link rel="alternate" hreflang="${HREFLANG[l]}" href="${urlFor(l)}" />`),
    `<link rel="alternate" hreflang="x-default" href="${urlFor('fr')}" />`,
  ].map((l) => '  ' + l).join('\n');
}

// Balises Open Graph et Twitter : l'aperçu affiché quand un lien est partagé
// (Facebook, LinkedIn, Messenger, texto). Sans elles, un lien partagé
// s'affiche comme une page vide. L'image est celle de la page si elle en
// déclare une (`image` dans PAGES), sinon le logo.
const OG_LOCALE = { fr: 'fr_CA', en: 'en_CA', es: 'es_MX', zh: 'zh_CN' };
const OG_IMAGE_DEFAUT = '/images/ModulimoLogoSobre.png';

function ogTags(page, lang) {
  const url = SITE + chemin(page, lang);
  const image = SITE + (page.image || OG_IMAGE_DEFAUT);
  return [
    `<meta property="og:title" content="${esc(page.title[lang])}" />`,
    `<meta property="og:description" content="${esc(page.desc[lang])}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:locale" content="${OG_LOCALE[lang]}" />`,
    ...LANGS.filter((l) => l !== lang).map((l) => `<meta property="og:locale:alternate" content="${OG_LOCALE[l]}" />`),
    `<meta name="twitter:card" content="${page.image ? 'summary_large_image' : 'summary'}" />`,
  ].map((l) => '  ' + l).join('\n');
}

// Favicon : celui de la page d'accueil, posé par le build sur toutes les
// pages. Les sources en déclaraient chacune un (ou aucun) et le site
// affichait deux logos différents selon la page.
const FAVICON = '<link rel="icon" type="image/png" href="/images/favicon_Modulimo.png" />';

function esc(s) {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function buildPage(page, lang, verrou) {
  let html = fs.readFileSync(page.src, 'utf-8');

  html = extractLang(html, lang);
  html = applyAlts(html, lang);
  html = absolutizeAssets(html);
  html = rewriteLinks(html, lang);

  // <html lang="…">
  //
  // La balise porte parfois d'autres attributs — src/produits/index.html a
  // gardé un class="lang-fr" de son site d'origine. L'ancien motif exigeait le
  // « > » juste après lang, si bien que cette page se déclarait en français
  // dans toutes ses versions traduites. La classe suit la langue elle aussi,
  // pour ne pas laisser deux indications contradictoires sur la même balise.
  html = html.replace(/<html([^>]*?)\slang="[a-zA-Z-]*"([^>]*)>/i,
    (m, avant, apres) => `<html${avant} lang="${lang}"${apres}>`);
  html = html.replace(/(<html[^>]*\sclass="[^"]*?)lang-[a-z-]+/i, `$1lang-${lang}`);

  // Avis de traduction, avant la fermeture du pied de page. Les trois pieds
  // de page du site n'ont pas la même forme, mais tous ferment sur </footer>.
  const avis = avisTraduction(lang);
  if (avis) html = html.replace('</footer>', avis + '\n  </footer>');

  // favicon unique : ceux des sources sont retirés
  html = html.replace(/\n?[ \t]*<link rel="(?:icon|shortcut icon|apple-touch-icon)"[^>]*>/gi, '');
  html = html.replace('</title>', '</title>\n  ' + FAVICON);

  // titre + meta description localisés
  html = html.replace(/<title>[^<]*<\/title>/i, `<title>${esc(page.title[lang]).replace(/&quot;/g, '"')}</title>`);
  const desc = `<meta name="description" content="${esc(page.desc[lang])}" />`;
  if (/<meta name="description"[^>]*>/i.test(html)) {
    html = html.replace(/<meta name="description"[^>]*>/i, desc);
  } else {
    html = html.replace(/<\/title>/i, `</title>\n  ${desc}`);
  }

  // canonical + hreflang juste après la meta description
  html = html.replace(desc, desc + '\n' + headLinks(page, lang) + '\n' + ogTags(page, lang));
  // og:title / og:description éventuellement écrits dans la source : les
  // nôtres, localisés, font foi.
  html = html.replace(/\n\s*<meta property="og:(?:type|site_name)"[^>]*>/g, '');
  html = html.replace('</title>', '</title>\n  <meta property="og:type" content="website" />\n  <meta property="og:site_name" content="Modulimo" />');

  // sélecteur de langue par URL
  html = html.replace(/<div class="lang-switch">[\s\S]*?<\/div>/, langSwitcher(page, lang));

  // cadenas de l'onglet Produits (voir js/cadenas.js)
  if (verrou) html = html.replace('</head>', teteCadenas(verrou) + '</head>');

  return html;
}

// ------------------------------------------------------------
// Pages protégées par NIP (protege: true dans PAGES)
// ------------------------------------------------------------
// GitHub Pages ne sert que des fichiers fixes : aucun serveur ne peut
// vérifier un mot de passe. La page générée est donc chiffrée en entier
// (AES-256-GCM, clé dérivée du NIP par PBKDF2-SHA256) et remplacée par un
// écran qui demande le NIP, déchiffre dans le navigateur et réécrit le
// document — les scripts de la page (formulaire, lightbox…) s'exécutent
// alors normalement.
//
// Le NIP n'est jamais écrit dans le dépôt, qui est public : il est fourni
// au build par la variable d'environnement MODULIMO_PIN. Sans elle, les
// pages protégées ne sont pas régénérées (les versions chiffrées déjà
// committées restent en place) — jamais publiées en clair.
//
// Limite à connaître : les sources src/produits/ restent lisibles sur
// GitHub. Ce chiffrement protège le site, pas le dépôt.
const PBKDF2_ITER = 600000;

// Code d'accès : un mot + des chiffres (ou tout texte d'au moins NIP_MIN
// caractères). Normalisé de la même façon au build et dans le navigateur :
// minuscules, sans espaces — « Velo 2026… » et « velo2026… » ouvrent pareil.
const NIP_MIN = 10;
function normaliserNip(s) { return String(s).normalize('NFC').toLowerCase().replace(/\s+/g, ''); }

// Visionneuse 3D du vélomobile (dossier du kit CAO : index.html + data/modele.json).
// Le modèle est chiffré avec la même clé que les pages protégées ;
// js/velo3d-cle.js le déchiffre dans le navigateur une fois le cadenas ouvert.
function publierVelo3d(dossier, cle, sel) {
  const sortie = 'velomobile-3d';
  fs.mkdirSync(path.join(sortie, 'data'), { recursive: true });
  let page = fs.readFileSync(path.join(dossier, 'index.html'), 'utf-8');
  if (!page.includes('<head>')) throw new Error('visionneuse 3D : <head> introuvable');
  page = page.replace('<head>', '<head>\n<meta name="robots" content="noindex, nofollow">\n<script src="/js/velo3d-cle.js"></script>\n<script src="/js/analytics.js" defer></script>');
  fs.writeFileSync(path.join(sortie, 'index.html'), page);
  const modele = fs.readFileSync(path.join(dossier, 'data', 'modele.json'), 'utf-8');
  fs.writeFileSync(path.join(sortie, 'data', 'modele.chiffre.json'), JSON.stringify(chiffrer(modele, cle, sel)));
  return [path.join(sortie, 'index.html'), path.join(sortie, 'data', 'modele.chiffre.json')];
}

// Visite 3D / VR de Pointe Est (dépôt PRIVÉ modulimo-vr) → /vr/
// La visite est en ACCÈS LIBRE : son code JavaScript est publié en clair, en
// un seul paquet (vr/app.json). Seule la maquette du vélomobile (tirée du kit
// CAO privé) reste chiffrée, avec la même clé que les pages protégées :
// vr/maquette.chiffre.json. js/vr-cle.js charge le paquet, déchiffre la
// maquette si le cadenas est ouvert (sinon la visite dessine une forme
// simple), puis lance la visite. Les imports relatifs entre modules
// deviennent des noms « @pe/… » que vr-cle.js relie, par une importmap, aux
// modules. Rien d'autre n'est publié du dépôt privé que la coquille HTML, la
// feuille de style et le logo — jamais assets/reference, README ni CLAUDE.md.
const VR_MAQUETTE = 'src/world/velomobileMaquette.data.js';
function publierVr(dossier, cle, sel, verrou) {
  const sortie = 'vr';
  fs.rmSync(sortie, { recursive: true, force: true });
  const modules = {};
  const parcourir = (rel) => {
    for (const nom of fs.readdirSync(path.join(dossier, rel))) {
      const r = path.posix.join(rel, nom);
      if (fs.statSync(path.join(dossier, r)).isDirectory()) parcourir(r);
      else if (nom.endsWith('.js') && nom !== 'keys.local.js') {
        modules[r] = fs.readFileSync(path.join(dossier, r), 'utf-8').replace(
          /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])(\.{1,2}\/[^'"]+)\2/g,
          (m, avant, q, spec) => avant + q + '@pe/' + path.posix.normalize(path.posix.join(path.posix.dirname(r), spec)) + q);
      }
    }
  };
  parcourir('src');
  if (!modules['src/main.js']) throw new Error('visite VR : src/main.js introuvable dans ' + dossier);
  fs.mkdirSync(path.join(sortie, 'src', 'ui'), { recursive: true });
  fs.mkdirSync(path.join(sortie, 'assets', 'brand'), { recursive: true });
  const maquette = modules[VR_MAQUETTE];
  if (!maquette) throw new Error('visite VR : ' + VR_MAQUETTE + ' introuvable dans ' + dossier);
  delete modules[VR_MAQUETTE];
  fs.writeFileSync(path.join(sortie, 'app.json'), JSON.stringify(modules));
  fs.writeFileSync(path.join(sortie, 'maquette.chiffre.json'), JSON.stringify(chiffrer(maquette, cle, sel)));
  // Coquille : index.html sans importmap ni module (vr-cle.js les recrée)
  let page = fs.readFileSync(path.join(dossier, 'index.html'), 'utf-8');
  const im = /<script type="importmap">([\s\S]*?)<\/script>/.exec(page);
  if (!im) throw new Error('visite VR : importmap introuvable');
  const imports = JSON.parse(im[1]).imports;
  page = page.replace(im[0], '').replace(/\s*<script type="module" src="src\/main\.js"><\/script>/, '');
  page = page.replace('</head>', `  <script>window.MODULIMO_VERROU=${JSON.stringify(verrou)};window.PE_IMPORTS=${JSON.stringify(imports)};window.PE_MAQUETTE=${JSON.stringify(VR_MAQUETTE)};</script>\n  <script src="/js/vr-cle.js" defer></script>\n  <script src="/js/analytics.js" defer></script>\n</head>`);
  fs.writeFileSync(path.join(sortie, 'index.html'), page);
  fs.copyFileSync(path.join(dossier, 'src', 'ui', 'style.css'), path.join(sortie, 'src', 'ui', 'style.css'));
  for (const f of ['logo_main.webp', 'favicon.png']) fs.copyFileSync(path.join(dossier, 'assets', 'brand', f), path.join(sortie, 'assets', 'brand', f));
  return [path.join(sortie, 'index.html'), path.join(sortie, 'app.json'), path.join(sortie, 'maquette.chiffre.json'), path.join(sortie, 'src/ui/style.css'), path.join(sortie, 'assets/brand/*')];
}

function chiffrer(html, cle, sel) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', cle, iv);
  const corps = Buffer.concat([c.update(html, 'utf-8'), c.final(), c.getAuthTag()]);
  return { sel: sel.toString('base64'), iv: iv.toString('base64'), data: corps.toString('base64'), iter: PBKDF2_ITER };
}

const PORTE = {
  titre:  { fr: 'Accès réservé', en: 'Restricted access', es: 'Acceso reservado', zh: '限制访问' },
  texte:  { fr: 'Cette section est réservée. Entrez le code d’accès qui vous a été remis.', en: 'This section is restricted. Enter the access code you were given.', es: 'Esta sección es reservada. Introduzca el código de acceso que se le entregó.', zh: '此栏目仅限授权访问。请输入您获得的访问码。' },
  champ:  { fr: 'Code d’accès', en: 'Access code', es: 'Código de acceso', zh: '访问码' },
  bouton: { fr: 'Entrer', en: 'Enter', es: 'Entrar', zh: '进入' },
  attente:{ fr: 'Vérification…', en: 'Checking…', es: 'Verificando…', zh: '验证中…' },
  erreur: { fr: 'Code d’accès incorrect.', en: 'Incorrect access code.', es: 'Código de acceso incorrecto.', zh: '访问码错误。' },
  format: { fr: 'Code d’accès trop court.', en: 'Access code too short.', es: 'Código de acceso demasiado corto.', zh: '访问码太短。' },
  retour: { fr: '← Retour à l\'accueil', en: '← Back to home', es: '← Volver al inicio', zh: '← 返回首页' },
};

// Fichier committé qui fixe le sel et contient un témoin chiffré : le
// cadenas vérifie le NIP en déchiffrant ce témoin, et le sel reste le même
// d'un build à l'autre — un build sans NIP garde ainsi les pages et le
// cadenas d'accord entre eux. Rien de secret dedans.
const VERROU_FICHIER = 'verrou.json';
const TEMOIN = 'modulimo';

function verrouPour(nip) {
  let v = null;
  try { v = JSON.parse(fs.readFileSync(VERROU_FICHIER, 'utf-8')); } catch (e) { v = null; }
  if (!nip) return v ? { verrou: v, cle: null } : { verrou: null, cle: null };
  if (v && v.iter === PBKDF2_ITER) {
    const cle = crypto.pbkdf2Sync(nip, Buffer.from(v.sel, 'base64'), v.iter, 32, 'sha256');
    try {
      const corps = Buffer.from(v.data, 'base64');
      const d = crypto.createDecipheriv('aes-256-gcm', cle, Buffer.from(v.iv, 'base64'));
      d.setAuthTag(corps.subarray(corps.length - 16));
      if (Buffer.concat([d.update(corps.subarray(0, corps.length - 16)), d.final()]).toString() === TEMOIN) {
        return { verrou: v, cle };
      }
    } catch (e) { /* NIP changé : nouveau sel ci-dessous */ }
  }
  const sel = crypto.randomBytes(16);
  const cle = crypto.pbkdf2Sync(nip, sel, PBKDF2_ITER, 32, 'sha256');
  v = chiffrer(TEMOIN, cle, sel);
  fs.writeFileSync(VERROU_FICHIER, JSON.stringify(v, null, 2) + '\n');
  return { verrou: v, cle };
}

// Injecté dans le <head> de chaque page : cache les liens vers Produits
// tant que le cadenas est fermé (sans clignotement : la classe est posée
// avant le rendu), puis charge le script du cadenas.
function teteCadenas(verrou) {
  return `  <style>html:not(.produits-ouverts) a[href$="/produits/"]{display:none!important}</style>
  <script>window.MODULIMO_VERROU=${JSON.stringify(verrou)};try{var mv=JSON.parse(localStorage.getItem('modulimo-produits')||'null');if(mv&&mv.sel===window.MODULIMO_VERROU.sel)document.documentElement.classList.add('produits-ouverts')}catch(e){}</script>
  <script src="/js/cadenas.js" defer></script>
`;
}

function pagePorte(page, lang, paquet) {
  const t = (k) => PORTE[k][lang];
  const accueil = lang === 'fr' ? '/' : '/' + lang + '/';
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow" />
  <title>${esc(t('titre'))} — Modulimo</title>
  ${FAVICON}
  <link href="https://fonts.googleapis.com/css2?family=Syne:wght@700;800&family=DM+Sans:wght@400;500&display=swap" rel="stylesheet">
  <style>
    :root { --off:#f7f5f0; --dark:#1a1a1a; --mid:#4a4a4a; --green:#2d7a4f; --border:#e0ddd8; --err:#b3261e; }
    *, *::before, *::after { box-sizing:border-box; margin:0; padding:0; }
    body { min-height:100vh; background:var(--off); color:var(--dark); font-family:'DM Sans',sans-serif; display:flex; align-items:center; justify-content:center; padding:24px 16px; }
    .porte { width:100%; max-width:420px; background:#fff; border:1px solid var(--border); padding:2.5rem 2rem; }
    .porte img { height:34px; width:auto; margin-bottom:2rem; display:block; }
    .tag { font-size:.68rem; font-weight:600; letter-spacing:.2em; text-transform:uppercase; color:var(--green); margin-bottom:.75rem; }
    h1 { font-family:'Syne',sans-serif; font-weight:800; font-size:1.7rem; line-height:1.15; margin-bottom:.75rem; }
    p { color:var(--mid); font-size:.95rem; line-height:1.6; margin-bottom:1.5rem; }
    label { display:block; font-size:.75rem; font-weight:500; letter-spacing:.04em; text-transform:uppercase; color:var(--mid); margin-bottom:.4rem; }
    input { width:100%; font:inherit; font-size:1.35rem; letter-spacing:.25em; padding:.7rem .8rem; border:1.5px solid var(--border); background:#fff; color:var(--dark); outline:none; }
    input:focus { border-color:var(--green); }
    button { margin-top:1rem; width:100%; font:inherit; font-weight:600; font-size:.95rem; padding:.85rem; border:none; background:var(--green); color:#fff; cursor:pointer; }
    button:disabled { opacity:.6; cursor:wait; }
    .msg { min-height:1.4em; margin-top:.75rem; font-size:.85rem; color:var(--err); }
    .retour { display:inline-block; margin-top:1.5rem; font-size:.85rem; color:var(--green); text-decoration:none; }
  </style>
</head>
<body>
  <main class="porte">
    <a href="${accueil}"><img src="/images/ModulimoLogoSobre.png" alt="Modulimo" /></a>
    <div class="tag">${esc(page.title[lang].split(' — ')[0])}</div>
    <h1>${esc(t('titre'))}</h1>
    <p>${esc(t('texte'))}</p>
    <form id="porte" autocomplete="off" novalidate>
      <label for="nip">${esc(t('champ'))}</label>
      <input id="nip" type="password" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off" required autofocus />
      <button type="submit" id="go">${esc(t('bouton'))}</button>
      <div class="msg" id="msg" role="alert" aria-live="polite"></div>
    </form>
    <a class="retour" href="${accueil}">${esc(t('retour'))}</a>
  </main>
  <script>
  (function () {
    var P = ${JSON.stringify(paquet)};
    var CLE = 'modulimo-produits';
    var b64 = function (s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); };
    var hex = function (u) { return Array.prototype.map.call(u, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); };
    var NIP_MIN = ${NIP_MIN};
    var normaliserNip = ${normaliserNip.toString()};
    var dehex = function (h) { return new Uint8Array(h.match(/../g).map(function (x) { return parseInt(x, 16); })); };

    function deriver(nip) {
      return crypto.subtle.importKey('raw', new TextEncoder().encode(nip), 'PBKDF2', false, ['deriveBits'])
        .then(function (k) { return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: b64(P.sel), iterations: P.iter }, k, 256); })
        .then(function (bits) { return new Uint8Array(bits); });
    }
    function ouvrir(brute) {
      return crypto.subtle.importKey('raw', brute, 'AES-GCM', false, ['decrypt'])
        .then(function (k) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(P.iv) }, k, b64(P.data)); })
        .then(function (buf) {
          try { localStorage.setItem(CLE, JSON.stringify({ sel: P.sel, cle: hex(brute) })); } catch (e) {}
          var html = new TextDecoder().decode(buf);
          document.open(); document.write(html); document.close();
        });
    }

    // Cadenas déjà ouvert (même NIP) : pas de nouvelle saisie. L'accès dure
    // jusqu'à ce que le visiteur referme le cadenas (js/cadenas.js).
    // On attend la fin du chargement : un document.open() lancé pendant que
    // la page se charge encore est ignoré par le navigateur.
    var memo = null;
    try {
      var v = JSON.parse(localStorage.getItem(CLE) || 'null');
      if (v && v.sel === P.sel) memo = v.cle;
    } catch (e) {}
    if (memo) {
      document.documentElement.style.visibility = 'hidden';
      var auto = function () {
        ouvrir(dehex(memo)).catch(function () {
          try { localStorage.removeItem(CLE); } catch (e) {}
          document.documentElement.style.visibility = '';
        });
      };
      if (document.readyState === 'complete') auto(); else window.addEventListener('load', auto);
    }

    var f = document.getElementById('porte'), champ = document.getElementById('nip'),
        go = document.getElementById('go'), msg = document.getElementById('msg');
    champ.addEventListener('input', function () { msg.textContent = ''; });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var nip = normaliserNip(champ.value);
      if (nip.length < NIP_MIN) { msg.textContent = ${JSON.stringify(t('format'))}; return; }
      go.disabled = true; go.textContent = ${JSON.stringify(t('attente'))};
      deriver(nip).then(ouvrir).catch(function () {
        go.disabled = false; go.textContent = ${JSON.stringify(t('bouton'))};
        msg.textContent = ${JSON.stringify(t('erreur'))}; champ.select();
      });
    });
  })();
  </script>
</body>
</html>
`;
}

function writeOut(chemin, html) {
  const dir = path.join('.', chemin);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html);
  return path.join(dir, 'index.html');
}

// Pages de redirection (anciens chemins). GitHub Pages ne fait pas de
// redirection côté serveur et le site n'utilise pas Jekyll : une page
// minimale renvoie aussitôt vers le nouveau chemin, déclare celui-ci comme
// canonique pour les moteurs et n'est pas indexée. Le lien visible sert si
// le rafraîchissement automatique est bloqué. Hors sitemap.
const REDIR = {
  titre: { fr: 'Page déplacée', en: 'Page moved', es: 'Página trasladada', zh: '页面已迁移' },
  texte: { fr: 'Cette page a déménagé :', en: 'This page has moved:', es: 'Esta página se ha trasladado:', zh: '本页面已迁移至：' },
};

function pageRedirection(page, lang) {
  const url = chemin(page, lang);
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex" />
  <meta http-equiv="refresh" content="0; url=${url}" />
  <link rel="canonical" href="${SITE + url}" />
  <title>${esc(REDIR.titre[lang])} — Modulimo</title>
  ${FAVICON}
</head>
<body style="font-family:sans-serif;padding:2rem;">
  <p>${esc(REDIR.texte[lang])} <a href="${url}">${esc(page.title[lang].split(' — ')[0])}</a></p>
</body>
</html>
`;
}

function buildSitemap() {
  const today = new Date().toISOString().slice(0, 10);
  const urls = [];
  for (const page of PAGES) {
    if (page.protege) continue; // derrière un NIP : rien à indexer
    for (const lang of LANGS) {
      const loc = SITE + chemin(page, lang);
      const alts = LANGS.map((l) =>
        `    <xhtml:link rel="alternate" hreflang="${HREFLANG[l]}" href="${SITE + chemin(page, l)}"/>`
      ).join('\n') + `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE + chemin(page, 'fr')}"/>`;
      urls.push(`  <url>\n    <loc>${loc}</loc>\n    <lastmod>${today}</lastmod>\n${alts}\n  </url>`);
    }
  }
  // pages hors build (FR seulement)
  urls.push(`  <url>\n    <loc>${SITE}/postuler/</loc>\n    <lastmod>${today}</lastmod>\n  </url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n        xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`;
}

function main() {
  process.chdir(__dirname);
  const written = [];
  const nipBrut = process.env.MODULIMO_PIN;
  const nip = nipBrut === undefined ? undefined : normaliserNip(nipBrut);
  if (nip !== undefined && nip.length < NIP_MIN) {
    throw new Error('MODULIMO_PIN doit compter au moins ' + NIP_MIN + ' caractères.');
  }
  // Un seul sel (celui de verrou.json) : la clé dérivée sert au cadenas et
  // à toutes les pages protégées, on ne ressaisit pas le NIP de l'une à l'autre.
  const { verrou, cle } = verrouPour(nip);
  const sel = verrou ? Buffer.from(verrou.sel, 'base64') : null;
  const sautees = [];
  for (const page of PAGES) {
    for (const lang of LANGS) {
      if (page.protege) {
        // Sources des pages protégées : dans le dépôt privé, copiées ici seulement
        // le temps du build (voir .github/workflows du dépôt privé).
        if (!cle || !fs.existsSync(page.src)) { sautees.push(page.route); break; }
        const html = buildPage(page, lang, verrou);
        written.push(writeOut(chemin(page, lang), pagePorte(page, lang, chiffrer(html, cle, sel))));
      } else {
        written.push(writeOut(chemin(page, lang), buildPage(page, lang, verrou)));
      }
      for (const ancienne of page.anciennes || []) {
        const de = (lang === 'fr' ? '' : '/' + lang) + '/' + ancienne;
        written.push(writeOut(de, pageRedirection(page, lang)));
      }
    }
  }
  if (sautees.length) {
    console.warn('⚠️  Pages protégées NON régénérées (' + sautees.join(', ') + ') : code d’accès'
      + ' (MODULIMO_PIN) ou sources absents.\n   Elles sont publiées par le dépôt privé des sources.');
  }
  if (cle && process.env.MODULIMO_VELO3D) written.push(...publierVelo3d(process.env.MODULIMO_VELO3D, cle, sel));
  if (cle && process.env.MODULIMO_VR) written.push(...publierVr(process.env.MODULIMO_VR, cle, sel, verrou));
  fs.writeFileSync('sitemap.xml', buildSitemap());
  fs.writeFileSync('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
  written.push('sitemap.xml', 'robots.txt');
  console.log('Généré :\n  ' + written.join('\n  '));
}

main();
