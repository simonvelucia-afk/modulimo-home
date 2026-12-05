// ============================================================
// MODULIMO — chargement de la visite 3D / VR de Pointe Est (/vr/)
// ============================================================
// La visite est en ACCÈS LIBRE : son code (dépôt privé modulimo-vr) est
// publié en clair dans vr/app.json (voir build.js → publierVr). Seule la
// maquette du vélomobile, tirée du kit CAO, reste CHIFFRÉE
// (vr/maquette.chiffre.json), avec la même clé que la page Produits. Ce script :
//   1. charge le paquet de modules JavaScript ;
//   2. si le cadenas du site est ouvert (clé en localStorage,
//      'modulimo-produits' = { sel, cle }, voir js/cadenas.js), déchiffre la
//      maquette ; sinon, la remplace par un module qui exporte null, et la
//      visite dessine une forme simple de vélomobile. Aucun code n'est demandé ;
//   3. crée une importmap qui relie les noms « @pe/… » et Three.js aux
//      modules, puis lance src/main.js.
(function () {
  'use strict';
  var CLE = 'modulimo-produits';
  var V = window.MODULIMO_VERROU;
  var MAQUETTE = window.PE_MAQUETTE || 'src/world/velomobileMaquette.data.js';
  var SANS_MAQUETTE = 'export const VELOMOBILE_MAQUETTE = null;\n';
  var lang = new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'fr'; // comme la visite : français par défaut
  var ERREUR = { fr: 'La visite n’a pas pu être chargée. Rechargez la page.', en: 'The tour could not be loaded. Reload the page.' };

  var b64 = function (s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); };
  var dehex = function (h) { return new Uint8Array(h.match(/../g).map(function (x) { return parseInt(x, 16); })); };

  function texteChargement(s) {
    var p = document.querySelector('.loader-text');
    if (p) p.textContent = s;
  }

  // Clé du cadenas, si le visiteur l'a ouvert sur modulimo.com
  function memo() {
    try { var m = JSON.parse(localStorage.getItem(CLE) || 'null'); return V && m && m.cle && m.sel === V.sel ? m : null; }
    catch (e) { return null; }
  }

  // Source du module de la maquette : déchiffrée si possible, sinon null (forme simple)
  function maquette() {
    var m = memo();
    if (!m || !window.crypto || !crypto.subtle) return Promise.resolve(SANS_MAQUETTE);
    return fetch('maquette.chiffre.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); })
      .then(function (P) {
        if (P.sel !== m.sel) throw new Error('cle');
        return crypto.subtle.importKey('raw', dehex(m.cle), 'AES-GCM', false, ['decrypt'])
          .then(function (k) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(P.iv) }, k, b64(P.data)); });
      })
      .then(function (buf) { return new TextDecoder().decode(buf); })
      .catch(function () { return SANS_MAQUETTE; });   // clé périmée ou fichier absent : forme simple
  }

  Promise.all([
    fetch('app.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); }),
    maquette(),
  ]).then(function (res) {
    var modules = res[0];
    modules[MAQUETTE] = res[1];
    var imports = Object.assign({}, window.PE_IMPORTS || {});
    Object.keys(modules).forEach(function (chemin) {
      imports['@pe/' + chemin] = URL.createObjectURL(new Blob([modules[chemin]], { type: 'text/javascript' }));
    });
    var s = document.createElement('script');
    s.type = 'importmap';
    s.textContent = JSON.stringify({ imports: imports });
    document.head.appendChild(s);
    return import('@pe/src/main.js');
  }).catch(function (e) {
    console.error(e);
    texteChargement(ERREUR[lang]);
  });
})();
