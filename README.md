modulimo-home
Site corporatif de MODULIMO — hébergé sur GitHub Pages.

## Langues (FR / EN / ES)

Chaque langue a ses propres URLs :

| Langue | URLs |
|---|---|
| Français (principale) | `/`, `/mobilite/`, `/immotique/`, `/projets/`, `/projets/pointe-est/`, `/produits/` |
| Anglais | `/en/`, `/en/mobilite/`, … |
| Espagnol | `/es/`, `/es/mobilite/`, … |

Les pages **sources** vivent dans `src/` et contiennent les trois langues
via `<span data-lang="fr|en|es">…</span>` (éléments adjacents = une « grappe »,
le build choisit la bonne langue ; si une grappe n'a pas de version EN/ES,
le français est utilisé en repli). Les attributs `alt` se traduisent avec
`data-alt-en` / `data-alt-es` sur l'image.

### Build

```bash
node build.js
```

Sans dépendance (Node ≥ 16). Génère :

- les pages FR à la racine et les pages `/en/`, `/es/` ;
- `lang` correct sur `<html>`, `<title>` et meta description localisés ;
- `canonical` + `hreflang` croisés (fr-CA, en, es, x-default) ;
- sélecteur de langue du header pointant vers l'URL équivalente ;
- `sitemap.xml` (avec alternates hreflang) et `robots.txt`.

⚠️ **Ne modifiez jamais les pages générées** (racine, `en/`, `es/`) : éditez
`src/**/index.html` puis relancez `node build.js` et committez le tout
(les pages générées doivent être committées — GitHub Pages sert la branche
`main` telle quelle, sans étape de build).

Titres et meta descriptions par langue : voir le tableau `PAGES` en tête
de `build.js`.

### Chemins propres à une langue et redirections

Une page peut avoir un chemin différent selon la langue (`routes` dans
`PAGES`) : la page Immotique est servie à `/immotique/`,
`/en/building-automation/`, `/es/inmotica/` et `/zh/immotique/`. Les liens
des sources s'écrivent toujours avec le slug français (`href="/immotique"`),
le build les traduit.

Les anciens chemins d'une page (`anciennes` dans `PAGES`) reçoivent une page
de redirection dans chaque langue (`meta refresh`, `canonical` vers le
nouveau chemin, `noindex`, lien visible) : `/securite/` et ses versions
`/en/`, `/es/`, `/zh/` renvoient vers la page Immotique.

### Pages protégées par NIP (`/produits/`)

Ces pages (toutes langues) sont chiffrées au build (AES-256-GCM, clé dérivée
du NIP à 10 chiffres par PBKDF2) et remplacées par un écran « Accès réservé ».
Le NIP n'est **jamais** dans le dépôt : il se passe au build.

```bash
MODULIMO_PIN=xxxxxxxxxx node build.js
```

**Cadenas** (`js/cadenas.js`) : l'onglet Produits — et tout lien vers
`/produits/` — est caché par défaut sur tout le site. Un cadenas en haut à
droite de l'en-tête demande le NIP ; ouvert, l'onglet réapparaît et la page
Produits s'ouvre sans nouvelle saisie. Le refermer retire l'accès (retour à
l'accueil si l'on est sur Produits). L'état est gardé dans le navigateur
jusqu'à ce qu'on referme le cadenas. `verrou.json` (committé, rien de
secret) fixe le sel et contient un témoin chiffré qui sert à vérifier le NIP.

**Visite VR** (`/vr/`, dépôt privé `modulimo-vr`) : en accès libre, avec un
bouton « Démo VR » visible par tous dans le menu. Seule la maquette du
vélomobile (tirée du kit CAO) est publiée chiffrée (`vr/maquette.chiffre.json`) :
cadenas ouvert, la visite l'affiche ; sinon, elle dessine une forme simple.
Publication : workflow « Publier la visite VR » (voir
`.github/workflows/publier-vr.yml` et `build.js` → `publierVr`).

Sans `MODULIMO_PIN`, le build régénère les autres pages et laisse les versions
chiffrées existantes intactes (jamais de publication en clair). Pour changer
le NIP, relancez simplement le build avec le nouveau. Elles sont exclues du
`sitemap.xml` et marquées `noindex`.

⚠️ Le dépôt est public : les sources `src/produits/` restent lisibles sur
GitHub. Le NIP protège le site, pas le dépôt.

## Structure

```
/
├── build.js                ← générateur FR/EN/ES (node build.js)
├── src/                    ← pages SOURCES trilingues (à éditer)
│   ├── index.html
│   ├── mobilite/index.html
│   ├── immotique/index.html
│   ├── projets/index.html
│   ├── projets/pointe-est/index.html
│   └── produits/index.html
├── index.html              ← GÉNÉRÉ (français)
├── mobilite/ immotique/ projets/ produits/  ← GÉNÉRÉS (français)
├── en/  es/                ← GÉNÉRÉS (anglais, espagnol)
├── postuler/               ← formulaire de candidature (hors build, FR)
├── js/                     ← scripts partagés (lead-form, analytics, …)
├── images/
├── supabase/               ← backend formulaire de leads (référence)
├── sitemap.xml  robots.txt ← GÉNÉRÉS
├── CNAME                   ← www.modulimo.com
└── README.md
```

## Formulaire de leads Pointe Est

Le formulaire (accueil, `/projets/`, `/projets/pointe-est/`) envoie vers
l'Edge Function Supabase `submit-lead-pointe-est` (projet Central).
Voir `supabase/README.md` pour le déploiement. Le client est `js/lead-form.js`
(URL de la fonction en constante en tête de fichier).

## Déploiement

GitHub Pages → branch `main` → dossier racine `/`

DNS GoDaddy

Enregistrements `A` (racine `@`) pointant vers GitHub Pages :
`185.199.108.153`
`185.199.109.153`
`185.199.110.153`
`185.199.111.153`

Enregistrement `CNAME` pour le sous-domaine `www` :
Nom : `www`
Valeur : `simonvelucia-afk.github.io`

## Page Produits (privée)

Les sources de `/produits/` et de la visionneuse `/velomobile-3d/` ne sont **pas** dans ce
dépôt public : elles vivent dans le dépôt privé des sources Produits, dont une GitHub Action
lance `node build.js` avec le code d'accès (`MODULIMO_PIN`) et pousse ici seulement les
versions **chiffrées** (`produits/`, `velomobile-3d/data/modele.chiffre.json`).
Un `node build.js` lancé ici sans ce code laisse ces pages telles quelles.
