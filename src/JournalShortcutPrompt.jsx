import { useRef, useState } from 'react'
import { Copy, Check } from 'lucide-react'
import { useLanguage } from './i18n/LanguageProvider.jsx'
import { JOURNAL_SHORTCUT_PROMPT, copyShortcutPrompt } from './journalShortcutPrompt.js'

export default function JournalShortcutPrompt() {
  const {text:tx} = useLanguage()
  const field = useRef(null)
  const [status,setStatus] = useState('')
  const [copying,setCopying] = useState(false)
  async function copy() {
    setCopying(true)
    const success = await copyShortcutPrompt(JOURNAL_SHORTCUT_PROMPT,field.current,navigator.clipboard,document)
    setStatus(success?'Prompt copié. Colle-le dans Raccourcis.':'Copie automatique indisponible. Sélectionne le prompt ci-dessous puis choisis Copier.')
    setCopying(false)
  }
  return <div className="journal-prompt-setup">
    <ol>
      <li>{tx('Copie le prompt ci-dessous.')}</li>
      <li>{tx('Ouvre l’app Raccourcis sur ton iPhone et touche + pour créer un raccourci.')}</li>
      <li>{tx('Dans le champ de description proposé par Apple Intelligence, colle le prompt et demande la création du raccourci.')}</li>
      <li>{tx('Vérifie les actions générées et conserve exactement le nom WHV Mate Journal.')}</li>
    </ol>
    <p>{tx('Si la création par description n’est pas proposée, utilise la configuration manuelle ci-dessous.')}</p>
    <button className="btn primary full journal-prompt-copy" type="button" disabled={copying} onClick={copy}>
      {status==='Prompt copié. Colle-le dans Raccourcis.'?<Check size={18}/>:<Copy size={18}/>} {tx('Copier le prompt')}
    </button>
    <label className="journal-prompt-field"><span>{tx('Prompt pour Raccourcis')}</span><textarea ref={field} readOnly rows={8} value={JOURNAL_SHORTCUT_PROMPT} spellCheck={false} lang="fr"/></label>
    {status&&<p role="status" aria-live="polite">{tx(status)}</p>}
    <a className="journal-prompt-help" href="https://support.apple.com/guide/shortcuts/apd84c576f8c/ios" target="_blank" rel="noopener noreferrer">{tx('Aide Apple : créer un raccourci')}</a>
  </div>
}
