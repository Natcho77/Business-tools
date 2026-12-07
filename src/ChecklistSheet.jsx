import { useRef } from 'react'
import { Check, ChevronRight, ListChecks, X } from 'lucide-react'
import { useLanguage } from './i18n/LanguageProvider.jsx'

export default function ChecklistSheet({items, checked, onToggle, onReset, complete, arrived}) {
  const {text:tx} = useLanguage()
  const dialog = useRef(null)
  return <>
    <button className="btn outline full whv-checklist-trigger" type="button" onClick={()=>dialog.current?.showModal()}>
      <ListChecks size={20}/><span>{tx('Ma checklist')}</span><small>{checked.length}/{items.length}</small><ChevronRight size={18}/>
    </button>
    <dialog ref={dialog} className="whv-checklist-dialog" aria-labelledby="whv-checklist-title" onClick={e=>{if(e.target===e.currentTarget)dialog.current.close()}}>
      <div className="whv-checklist-sheet">
        <header><h2 id="whv-checklist-title">{tx('Bien s’installer')}</h2><button type="button" className="whv-icon-button" aria-label={tx('Fermer')} onClick={()=>dialog.current.close()}><X size={20}/></button></header>
        <div className="v2-checklist-box">{items.map(([id,label,description])=><label key={id} className={checked.includes(id)?'done':''}>
          <input type="checkbox" checked={checked.includes(id)} onChange={()=>onToggle(id)}/><span className="v2-check-bubble" aria-hidden="true">{checked.includes(id)&&<Check size={17}/>}</span><span><strong>{tx(label)}</strong><small>{tx(description)}</small></span>
        </label>)}</div>
        {arrived&&complete&&<button className="v2-text-link" type="button" onClick={onReset}>{tx('Revoir ma checklist d’arrivée')}</button>}
      </div>
    </dialog>
  </>
}
