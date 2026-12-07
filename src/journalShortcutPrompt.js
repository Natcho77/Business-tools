export const APPLE_SHORTCUT_NAME = 'WHV Mate Journal'

export const JOURNAL_SHORTCUT_PROMPT = `Crée un raccourci nommé exactement « ${APPLE_SHORTCUT_NAME} » pour importer UN souvenir de WHV Mate dans l’app Journal d’Apple. Construis les actions du raccourci, pas une action « Utiliser le modèle » qui répondrait à ce texte à chaque exécution.

Le raccourci sera lancé par WHV Mate avec une Entrée du raccourci de type texte contenant un objet JSON. Ne demande pas de coller les données et ne lis pas le presse-papiers à l’exécution.

1. Convertis l’Entrée du raccourci en dictionnaire. Si elle est vide, si le JSON est invalide ou si schema ne vaut pas "whv-mate-journal-v1", affiche une alerte et arrête sans créer d’entrée.
2. Lis title (titre), markdown (texte complet), date (date locale au format YYYY-MM-DDT12:00:00) et photo_urls (liste de liens HTTPS temporaires, éventuellement vide). Préserve le texte : ne le résume ni ne le réécris.
3. Convertis date en date locale. Utilise-la explicitement comme Date de l’entrée, et non la date du jour. Préserve le jour du souvenir sans conversion en UTC.
4. Initialise une liste Photos vide. Pour chaque lien de photo_urls, télécharge son contenu, convertis-le en image si nécessaire et ajoute l’image à Photos. Termine toute la boucle avant de créer l’entrée. Si un téléchargement échoue, affiche une alerte indiquant de préparer à nouveau l’export dans WHV Mate et arrête sans créer une entrée partielle. Une liste photo_urls vide doit fonctionner sans photo.
5. Utilise UNE SEULE FOIS l’action Journal « Créer une entrée », avec title pour le titre, markdown pour le texte, la date convertie pour Date de l’entrée et Photos pour les médias. N’ajoute pas les liens bruts dans le texte. Ne crée jamais une entrée par photo.
6. Laisse les autorisations et confirmations iOS nécessaires. Si un champ requis n’est pas disponible dans l’action Journal sur cet iPhone, signale-le au lieu de substituer silencieusement une autre valeur. Ne relance pas automatiquement la création en cas d’erreur pour éviter les doublons.

Enregistre le raccourci sous le nom exact « ${APPLE_SHORTCUT_NAME} ». Ne lance pas un test avec des données inventées : le premier essai sera déclenché depuis un vrai souvenir dans WHV Mate.`

// Never report success when the clipboard is unavailable or rejects access.
export async function copyShortcutPrompt(text, field, clipboard, document) {
  try { await clipboard.writeText(text); return true } catch {}
  try {
    field.focus()
    field.select()
    field.setSelectionRange(0, text.length)
    return document.execCommand('copy') === true
  } catch { return false }
}
