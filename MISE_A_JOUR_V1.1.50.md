# V1.1.50 — Checklist, couleurs et Journal Apple

Patch sur V1.1.49. Extraire puis copier les fichiers à la racine en conservant les dossiers.

## Ajustements

- Checklist : retrait des commandes Afficher/Masquer au bas du panneau. Fermeture par la croix, le fond ou Échap ; cases et sauvegarde conservées. La commande de réinitialisation d’une checklist terminée reste disponible.
- Échéances : tuiles des démarches teintées et icônes distinctes par catégorie, adaptées au mode clair/sombre et avec un état sélectionné visible.
- Préférences : icônes de Découvrir les gestes et Couleur dans la couleur d’accent du thème.
- Journal Apple : instructions pour ouvrir Raccourcis, toucher + et utiliser le champ de description lorsqu’il est proposé. Bouton Copier le prompt, texte sélectionnable et message honnête si la copie automatique n’est pas autorisée. Ancienne configuration manuelle conservée dans un sous-panneau.

Le prompt de configuration (en français) utilise le nom exact WHV Mate Journal et le format réellement transmis par l’app : schema, title, markdown, date, photo_urls. Il demande une seule entrée, la date du souvenir et toutes les images téléchargées avant la création. Il ne contient aucune donnée personnelle et n’est pas exécuté automatiquement. Les instructions autour du prompt sont traduites dans les quatre langues de l’interface.

La génération depuis une description dépend de la disponibilité d’Apple Intelligence. Documentation consultée : https://support.apple.com/en-tj/guide/shortcuts/apd84c576f8c/ios

## Vérification

- 200 tests automatiques passent, dont trois tests de copie (succès, refus avec repli, échec sans faux message de succès).
- JSX/CSS vérifiés et compilation Vite réussie ; avertissement de taille du bundle déjà présent.
- Intégrité du ZIP et reconstitution exacte depuis V1.1.49 vérifiées.
- Pas de test sur un iPhone réel ni de création effective d’un raccourci Apple pendant cette livraison. Vérifier les actions générées et l’entrée obtenue sur l’appareil.

Aucune migration SQL, aucune modification du format d’export, aucun ZIP complet.
