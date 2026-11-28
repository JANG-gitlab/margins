# margins.

Boutique concept d'une capsule fictive UNIQLO and retardead, autour du morceau *Loser* (retardead feat. dead77v). Projet personnel, sans lien avec UNIQLO.

Tout ce qui est dessiné l'est en direct, à la craie : un moteur de scribble maison sur canvas (traits repassés, hachures, tremblement image par image), un papier en WebGL, GSAP pour le scroll.

## Lancer

```bash
npm install
npm run dev
```

`npm run build` sort une version obfusquée dans `dist/`.

## Où regarder

- `src/scribble.js` : le moteur de dessin
- `src/shop.js` : grille, fiche produit, panier
- `src/garments.js`, `src/doodles.js` : vêtements et dessins vectorisés
- `src/crt.js`, `src/paper.js` : la télé de l'archive et le papier
- `scripts/trace.mjs` : vectorisation des dessins d'origine
