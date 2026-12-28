@AGENTS.md

# Oz Vocab 2.0 : consignes du projet

Ce dépôt (`yanis08pla/oz-vocab-site`) est la seule version officielle.
Ne pas travailler dans `yanis08pla/oz-vocab-2` (vide) ni `loukaleroy11-ship-it/oz-vocab` (ancienne version).

## But

Application d'apprentissage de l'anglais pour francophones, de A2 à C1. Deux objectifs, pas plus :

1. le vocabulaire, jusqu'au niveau C1 ;
2. l'expression spontanée et naturelle.

Une fonction qui ne sert directement aucun des deux ne s'ajoute pas : le signaler et demander.

## Règles produit

- Pas de compréhension orale, de dictée audio ni de transcription. L'audio sert à écouter un mot ou
  une phrase, puis à répéter.
- La prononciation australienne est la référence visée. Les enregistrements actuels sont britanniques
  et américains : toujours dire quel accent est lu.
- Application légère, intuitive et rapide, utilisable d'abord sur téléphone.
- Interface en français simple.

`docs/plan.md` prévoit une phase 7 « Compréhension et expression » : la partie compréhension contredit
ces règles. Ne pas la commencer sans décision explicite.

## Où chercher

- Technique et sécurité : `docs/architecture.md`
- Tables et accès : `docs/base-de-donnees.md`
- Fiches, questions, leçons, audio : `content/README.md`
- Lancement et mise en ligne : `docs/installation.md`

## À ne pas casser

- RLS protège les données de chaque utilisateur. Ne jamais la contourner ni utiliser la clé `service_role`.
- La progression s'écrit par les fonctions serveur, jamais directement depuis le navigateur.
- Ne pas modifier une migration existante : en ajouter une nouvelle dans `supabase/migrations/`.
- Ne pas modifier `supabase/seed.sql` ni `supabase/install.sql` à la main : changer `content/` ou les
  migrations, puis lancer `npm run content:build`.
- Ne jamais inventer un niveau, une fréquence ou une prononciation manquante.
- Aucun secret dans le dépôt, qui est public.

## Façon de travailler

- Une demande à la fois, sur une branche. Ne pas envoyer directement sur `main`.
- Corriger les bugs avant d'ajouter des fonctions.
- Avant de proposer une modification : `npm run lint`, `npm run typecheck`, `npm test`.
  Ajouter `npm run test:db` si la base change et `npm run test:e2e` si un parcours change.
- Dire clairement ce qui n'a pas été testé.
- Expliquer le résultat en français simple : ce qui change à l'écran et comment le vérifier.
- Mettre à jour `docs/` quand un choix technique ou le plan change.
