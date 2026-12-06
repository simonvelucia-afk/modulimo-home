// MODULIMO — Google Analytics 4 + bandeau de consentement (Loi 25 / RGPD)
// Mesure désactivée par défaut, activée seulement après consentement explicite.
(function () {
  'use strict';

  var GA_ID = 'G-EWP5ER8KFJ';
  var STORAGE_KEY = 'ga_consent';
  var MAX_ATTENTE = 50;

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  window._gaConsent = localStorage.getItem(STORAGE_KEY);
  window._gaLoaded = false;

  // Langue de la page (posée par le build sur <html lang>). Elle fait
  // autorité pour la bannière et sert de dimension dans GA4 : sans elle,
  // GA4 ne connaît que la langue du navigateur, pas la version consultée.
  var LANG = (document.documentElement.lang || 'fr').slice(0, 2).toLowerCase();

  // Section du site (groupe de contenu GA4) : premier segment du chemin,
  // préfixe de langue retiré. « / » et « /en/ » → accueil.
  var SECTION = (function () {
    var segs = window.location.pathname.split('/').filter(Boolean);
    if (segs.length && /^(en|es|zh)$/.test(segs[0])) segs.shift();
    return segs[0] || 'accueil';
  })();

  // Trafic interne : visiter n'importe quelle page avec ?interne=1 marque ce
  // navigateur comme interne (?interne=0 retire la marque). Les hits portent
  // alors traffic_type=internal, que le filtre « Trafic interne » de GA4
  // exclut des rapports. A faire une fois par appareil / navigateur.
  var INTERNE_KEY = 'ga_interne';
  try {
    var q = new URLSearchParams(window.location.search).get('interne');
    if (q === '1') localStorage.setItem(INTERNE_KEY, '1');
    else if (q === '0') localStorage.removeItem(INTERNE_KEY);
    window._gaInterne = localStorage.getItem(INTERNE_KEY) === '1';
  } catch (e) { window._gaInterne = false; }

  // Événements émis avant que le visiteur ait répondu à la bannière
  // (ex. landing_view au chargement, impressions de sections). Ils sont
  // gardés en mémoire — jamais envoyés — puis transmis s'il accepte, et
  // jetés s'il refuse. Sans cela, la première visite d'un nouveau visiteur
  // perdait ces événements et faussait les entonnoirs.
  var enAttente = [];

  function loadGA() {
    window['ga-disable-' + GA_ID] = false;
    if (window._gaLoaded) return;
    window._gaLoaded = true;

    // Ordre standard de Google : js, set, config sont mis en file AVANT le
    // chargement du script, pour qu'aucun événement ne précède la config.
    var commun = { page_lang: LANG, content_group: SECTION };
    if (window._gaInterne) commun.traffic_type = 'internal';
    window.gtag('js', new Date());
    window.gtag('set', commun);
    window.gtag('config', GA_ID);

    enAttente.forEach(function (ev) { window.gtag('event', ev[0], ev[1]); });
    enAttente = [];

    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(s);
  }

  // Retrait du consentement : coupe l'envoi et efface les témoins _ga.
  function couperGA() {
    window['ga-disable-' + GA_ID] = true;
    var hote = window.location.hostname;
    var domaines = ['', hote, '.' + hote, '.' + hote.replace(/^www\./, '')];
    document.cookie.split(';').forEach(function (c) {
      var nom = c.split('=')[0].trim();
      if (nom !== '_ga' && nom.indexOf('_ga_') !== 0 && nom !== '_gid') return;
      domaines.forEach(function (d) {
        document.cookie = nom + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + (d ? '; domain=' + d : '');
      });
    });
  }

  if (window._gaConsent === 'granted') loadGA();

  window.trackFeature = function (category, action, details) {
    if (window._gaConsent === 'denied' || typeof window.gtag !== 'function') return;
    var payload = { feature_category: category };
    if (details) {
      for (var k in details) if (Object.prototype.hasOwnProperty.call(details, k)) payload[k] = details[k];
    }
    if (window._gaConsent === 'granted') window.gtag('event', action, payload);
    else if (enAttente.length < MAX_ATTENTE) enAttente.push([action, payload]);
  };

  var T = {
    fr: {
      aria: 'Consentement aux témoins',
      texte: 'Nous utilisons Google Analytics (IP anonymisée) pour mesurer la fréquentation du site. Acceptez-vous ces témoins&nbsp;?',
      politique: 'Politique de confidentialité',
      accepter: 'Accepter', refuser: 'Refuser', gerer: 'Gérer les témoins', prefixe: ''
    },
    en: {
      aria: 'Cookie consent',
      texte: 'We use Google Analytics (anonymised IP) to measure site traffic. Do you accept these cookies?',
      politique: 'Privacy Policy',
      accepter: 'Accept', refuser: 'Decline', gerer: 'Manage cookies', prefixe: '/en'
    },
    es: {
      aria: 'Consentimiento de cookies',
      texte: 'Utilizamos Google Analytics (IP anonimizada) para medir las visitas al sitio. ¿Acepta estas cookies?',
      politique: 'Política de privacidad',
      accepter: 'Aceptar', refuser: 'Rechazar', gerer: 'Gestionar cookies', prefixe: '/es'
    },
    zh: {
      aria: 'Cookie 同意',
      texte: '我们使用 Google Analytics（IP 已匿名化）统计网站访问量。您是否接受这些 Cookie？',
      politique: '隐私政策',
      accepter: '接受', refuser: '拒绝', gerer: '管理 Cookie', prefixe: '/zh'
    }
  };
  var t = T[LANG] || T.fr;

  // force : réaffiche la bannière même si un choix existe (retrait ou
  // changement d'avis, exigé par la Loi 25).
  function showBanner(force) {
    if (!force && (window._gaConsent === 'granted' || window._gaConsent === 'denied')) return;
    if (document.getElementById('ga-consent-banner')) return;

    var banner = document.createElement('div');
    banner.id = 'ga-consent-banner';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-label', t.aria);
    banner.style.cssText = [
      'position:fixed', 'bottom:16px', 'left:16px', 'right:16px',
      'max-width:520px', 'margin:0 auto',
      'background:#1e3d32', 'color:#fff',
      'padding:18px 20px', 'border-radius:10px',
      'box-shadow:0 8px 32px rgba(0,0,0,.25)',
      'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif',
      'font-size:.92rem', 'line-height:1.5', 'z-index:10000'
    ].join(';');
    banner.innerHTML =
      '<p style="margin:0 0 12px;">' + t.texte +
      ' <a href="' + t.prefixe + '/confidentialite/" style="color:#fff;text-decoration:underline;">' + t.politique + '</a></p>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
      '<button type="button" id="ga-accept" style="background:#3a7a62;color:#fff;border:0;padding:9px 18px;border-radius:6px;font-size:.9rem;cursor:pointer;font-weight:600;">' + t.accepter + '</button>' +
      '<button type="button" id="ga-reject" style="background:transparent;color:#fff;border:1px solid rgba(255,255,255,.4);padding:9px 18px;border-radius:6px;font-size:.9rem;cursor:pointer;">' + t.refuser + '</button>' +
      '</div>';
    document.body.appendChild(banner);

    document.getElementById('ga-accept').addEventListener('click', function () {
      localStorage.setItem(STORAGE_KEY, 'granted');
      window._gaConsent = 'granted';
      loadGA();
      banner.remove();
    });
    document.getElementById('ga-reject').addEventListener('click', function () {
      localStorage.setItem(STORAGE_KEY, 'denied');
      window._gaConsent = 'denied';
      enAttente = [];
      couperGA();
      banner.remove();
    });
  }

  window.modulimoConsentement = function () { showBanner(true); };

  // Lien « Gérer les témoins » : ajouté à côté du lien de politique de
  // confidentialité du pied de page, et branché sur tout élément
  // [data-consent-manage] (ex. bouton de la page de confidentialité).
  function brancherGestion() {
    var lien = document.querySelector('footer a[href*="/confidentialite"]');
    if (lien && !document.getElementById('ga-gerer')) {
      var a = document.createElement('a');
      a.id = 'ga-gerer';
      a.href = '#';
      a.setAttribute('data-consent-manage', '');
      a.textContent = t.gerer;
      a.style.marginLeft = '12px';
      if (lien.getAttribute('style')) a.setAttribute('style', lien.getAttribute('style') + ';margin-left:12px');
      lien.parentNode.insertBefore(a, lien.nextSibling);
    }
    document.addEventListener('click', function (e) {
      var el = e.target.closest && e.target.closest('[data-consent-manage]');
      if (!el) return;
      e.preventDefault();
      showBanner(true);
    });
  }

  function init() { brancherGestion(); showBanner(false); }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
