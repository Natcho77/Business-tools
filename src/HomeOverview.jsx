import {loadHomeSavings, homeSavingsValues} from './homeSavings.js'
import HoursPage from './HoursPage.jsx'
import ChecklistSheet from './ChecklistSheet.jsx'
import { LogoMark } from './LogoChoices.jsx'
import {Deadlines} from './V11Settings.jsx'
import PlacesMap from './PlacesMap.jsx'
import BackpackerGuide from './BackpackerGuide.jsx'
import { localeFor } from './i18n/core.js'
import { useLanguage } from './i18n/LanguageProvider.jsx'
import { useEffect, useRef, useState } from 'react'
import { bindPinHold } from './pinHold.js'
import { suggestedPin, secondaryHomeCards } from './defaultPreferences.js'
import { ArrowLeft, ArrowRight, BookHeart, BriefcaseBusiness, CalendarDays, Check, CheckCircle2, ChevronRight, Compass, Globe2, MapPin, PiggyBank, Plane, Plus, Wallet, X } from 'lucide-react'
import { supabase } from './supabase'
import { getVisaWorkGoal } from './visaGoals'
import { countryFlagFromName, flagEmoji, getPlaceSuggestions, localCountryName, canonicalCountryName } from './placesCatalog'

const CHECKLIST = [
  ['esim', 'Activer une eSIM australienne', 'Telstra, Boost Mobile…'],
  ['bank', 'Ouvrir un compte bancaire', 'CommBank, Westpac… · BSB et numéro de compte'],
  ['tfn', 'Demander mon TFN', 'Numéro fiscal australien'],
  ['super', 'Choisir mon fonds de super', 'Hostplus, AustralianSuper…'],
  ['cv', 'Préparer mon CV australien', 'Adapté aux emplois recherchés'],
  ['ticket', 'Formations et tickets nécessaires', 'White Card, permis… selon ton métier'],
]
const PIN_CHOICES = [
  ['visa', 'Objectif visa', 'Tes jours déclarés pour la prochaine année'],
  ['net', 'Net gagné', 'Ce que tu as touché depuis ton arrivée'],
  ['saving', 'Épargne', 'Ton objectif d’épargne personnel'],
  ['travel', 'Mes voyages', 'Tes villes et pays visités'],
]
// Un cache par compte permet d'utiliser l'accueil même si la migration SQL
// n'est pas encore appliquée. Quand Supabase redevient accessible, on le synchronise.
const homeStorageKey = userId => `whv-mate:home-ui:v2:${userId}`
function readHomeCache(userId) {
  try {
    const record = JSON.parse(window.localStorage.getItem(homeStorageKey(userId)) || 'null')
    return record?.prefs && typeof record.prefs === 'object' ? record : null
  } catch (_) { return null }
}
function writeHomeCache(userId, prefs, pending) {
  try {
    window.localStorage.setItem(homeStorageKey(userId), JSON.stringify({ prefs, pending: Boolean(pending) }))
  } catch (_) { /* Stockage local indisponible, l'interface reste utilisable. */ }
}
function syncErrorMessage(error) {
  const detail = [error?.code, error?.message, error?.details].filter(Boolean).join(' ')
  if (/home_ui|42703|PGRST204/i.test(detail)) {
    return 'Choix conservé sur cet appareil. Pour le synchroniser avec ton compte, applique le SQL V2.1 dans Supabase.'
  }
  return 'Choix conservé sur cet appareil. La synchronisation avec ton compte est momentanément indisponible.'
}
const moneyFor = (language,value) => new Intl.NumberFormat(localeFor(language), { maximumFractionDigits: 0 }).format(Number(value) || 0)
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}` }
const dayDiff = (iso) => { if (!iso) return null; const [a,b,c]=iso.split('-').map(Number), [y,m,d]=today().split('-').map(Number); return Math.round((Date.UTC(a,b-1,c)-Date.UTC(y,m-1,d))/86400000) }
const displayDateFor = (language,iso) => iso ? new Date(`${iso}T12:00:00`).toLocaleDateString(localeFor(language),{day:'numeric',month:'long',year:'numeric'}) : 'À définir'
// Appui long : défilement libre durant 0,6 s, puis protection des micro-mouvements.
function LongPressCard({ children, onOpen, onPin, className = '', label }) {
  const {text: tx} = useLanguage()
  const card = useRef(null)
  const callbacks = useRef({onOpen, onPin})
  const [pressing, setPressing] = useState(false)
  useEffect(() => { callbacks.current = {onOpen, onPin} }, [onOpen, onPin])
  useEffect(() => bindPinHold(card.current, {
    onPressing: setPressing,
    onOpen: () => callbacks.current.onOpen(),
    onPin: () => callbacks.current.onPin(),
  }), [])
  return <button ref={card} type="button" aria-label={tx("{0}. Maintenir 2 secondes pour le mettre en premier.", [tx(label)])}
    className={`${className} v2-longpress-card${pressing ? ' is-pressing' : ''}`}>
    {children}
    <span className="v2-longpress-meter" aria-hidden="true"><span /></span>
  </button>
}

export default function HomeOverview({ logoChoice=2, user, profile, journey, goal, onJourneySaved, onOpenWork, onOpenMoney, onOpenJournal, screen, setScreen, placesReturn, onPlacesBack }) {
  const {text: tx, language} = useLanguage()

  const [prefs, setPrefs] = useState(null)
  const prefsRef = useRef({})
  const saveQueue = useRef(Promise.resolve())
  const editsDuringLoad = useRef(0)
  const [prefsError, setPrefsError] = useState('')
  const [intro, setIntro] = useState(false)
  const [picker, setPicker] = useState(false)
  const [draftPin, setDraftPin] = useState(null)
  const [totals, setTotals] = useState(null)
  const [totalsError, setTotalsError] = useState('')
  const [savingsState, setSavingsState] = useState(null)
  const savingsCurrent = savingsState?.userId===user.id && savingsState?.journeyId===journey?.id ? savingsState : null
  const savings = homeSavingsValues(savingsCurrent?.data, goal, journey)
  const [placeKind, setPlaceKind] = useState('australia')
  const [newPlace, setNewPlace] = useState('')
  const [placeError, setPlaceError] = useState('')
  const [suggestionsOpen, setSuggestionsOpen] = useState(false)
  const [highlightedPlace, setHighlightedPlace] = useState(0)
  const [editingArrival, setEditingArrival] = useState(false)
  const [editingPlanned, setEditingPlanned] = useState(false)
  const [arrivalDate, setArrivalDate] = useState(journey?.actual_arrival || today())
  const [plannedDate, setPlannedDate] = useState(journey?.planned_arrival || '')
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const [toast, setToast] = useState('')
  const toastTimer = useRef(null)
  const placePickerRef = useRef(null)
  const placeInputRef = useRef(null)
  const optionTouchRef = useRef(null)
  const arrived = Boolean(journey?.actual_arrival || journey?.visa_status === 'active')
  const visaReceived = arrived || ['granted','active'].includes(journey?.visa_status)
  const visaGoal = getVisaWorkGoal(journey?.visa_number,journey?.passport_group)
  const canPinVisa = visaGoal.days != null && (prefs?.showVisa ?? journey?.second_year_goal!=='no')
  const suggestion = suggestedPin(journey)
  const rec = suggestion==='visa'&&!canPinVisa?'net':suggestion
  const pinnedPref = prefs?.pinned || rec
  const pinned = (pinnedPref === 'visa' && !canPinVisa) ? rec : pinnedPref
  const name = profile?.display_name?.trim() || user?.email?.split('@')[0] || tx("voyageur")
  const places = prefs?.places || { australia: [], countries: [] }
  const suggestions = getPlaceSuggestions(placeKind, newPlace, 9, language)
  const checked = prefs?.checklist || []
  const allDone = CHECKLIST.every(([id]) => checked.includes(id))

  useEffect(() => {
    let active = true
    const uid = user.id
    const cached = readHomeCache(uid)
    const initial = cached?.prefs || { pinned: rec, introSeen: false, checklist: [], places: { australia: [], countries: [] } }
    prefsRef.current = initial
    setPrefs(initial)
    setPrefsError('')
    editsDuringLoad.current = 0
    const initialEdits = editsDuringLoad.current

    async function load() {
      const { data, error } = await supabase.from('profiles').select('home_ui').eq('id', uid).maybeSingle()
      if (!active) return
      if (error || !data) {
        setPrefsError(syncErrorMessage(error))
        if (!prefsRef.current.introSeen) { setDraftPin(prefsRef.current.pinned || rec); setIntro(true) }
        return
      }
      // Une action faite pendant le chargement, ou une préférence en attente
      // depuis le téléphone, ne doit jamais être écrasée par le serveur.
      if (cached?.pending || editsDuringLoad.current !== initialEdits) {
        setPrefsError('')
        syncPrefs()
        if (!prefsRef.current.introSeen) { setDraftPin(prefsRef.current.pinned || rec); setIntro(true) }
        return
      }
      const remote = data.home_ui && typeof data.home_ui === 'object' ? data.home_ui : {}
      prefsRef.current = remote
      setPrefs(remote)
      writeHomeCache(uid, remote, false)
      setPrefsError('')
      if (!remote.introSeen) { setDraftPin(remote.pinned || rec); setIntro(true) }
      else setIntro(false)
    }
    load()
    return () => { active = false }
  }, [user.id])

  useEffect(() => {
    if (!user.id || !journey?.id) return
    let active=true
    supabase.from('payslips').select('net_amount,days_worked_reported,visa_days_marked,review_status')
      .eq('user_id',user.id).eq('journey_id',journey.id).then(({data,error}) => {
        if (!active) return
        if (error) {setTotalsError('Paies indisponibles');return}
        const valid = (data||[]).filter(p=>p.review_status==='verified')
        setTotals({net:valid.reduce((s,p)=>s+Number(p.net_amount||0),0),
          visaDays:valid.reduce((s,p)=>s+(p.visa_days_marked?Number(p.days_worked_reported||0):0),0),count:valid.length})
      })
    return () => {active=false}
  },[user.id,journey?.id])
  useEffect(() => {
    let active=true
    setSavingsState(null)
    if (!user.id || !journey?.id) return
    loadHomeSavings(supabase,user.id,journey.id).then(
      data => { if(active) setSavingsState({userId:user.id,journeyId:journey.id,data}) },
      () => { if(active) setSavingsState({userId:user.id,journeyId:journey.id,error:true}) },
    )
    return () => {active=false}
  },[user.id,journey?.id])
  useEffect(()=>{setPlannedDate(journey?.planned_arrival||'');setArrivalDate(journey?.actual_arrival||today())},[journey?.planned_arrival,journey?.actual_arrival])
  useEffect(()=>()=>{if(toastTimer.current)clearTimeout(toastTimer.current)},[])

  // Sur iOS Safari, ne pas fermer la liste sur le blur du champ : le clic de
  // sélection peut arriver ensuite. On ferme uniquement en touchant ailleurs.
  useEffect(() => {
    if (screen !== 'places') return
    const closeOutside = event => {
      if (placePickerRef.current && !placePickerRef.current.contains(event.target)) {
        setSuggestionsOpen(false)
      }
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [screen])

  const notify = msg => {setToast(msg);if(toastTimer.current)clearTimeout(toastTimer.current);toastTimer.current=setTimeout(()=>setToast(''),3300)}
  // Tous les changements sont appliqués tout de suite dans l'interface.
  // La sauvegarde sur le compte est ensuite tentée, sans bloquer l'app.
  function syncPrefs() {
    const uid = user.id
    saveQueue.current = saveQueue.current.catch(() => {}).then(async () => {
      const snapshot = prefsRef.current
      try {
        const { data, error } = await supabase.from('profiles')
          .update({ home_ui: snapshot }).eq('id', uid).select('id').maybeSingle()
        if (error || !data) {
          setPrefsError(syncErrorMessage(error))
        } else if (prefsRef.current === snapshot) {
          writeHomeCache(uid, snapshot, false)
          setPrefsError('')
        }
      } catch (error) {
        setPrefsError(syncErrorMessage(error))
      }
    })
    return saveQueue.current
  }
  function savePrefs(partial) {
    const next = { ...prefsRef.current, ...partial }
    prefsRef.current = next
    editsDuringLoad.current += 1
    setPrefs(next)
    writeHomeCache(user.id, next, true)
    return syncPrefs()
  }
  function pin(value) {
    if (value === 'visa' && !canPinVisa) return
    if (!PIN_CHOICES.some(([id]) => id === value)) return
    savePrefs({ pinned: value })
    notify('Accueil personnalisé')
  }
  function finishIntro(choice) {
    savePrefs({ pinned: choice, introSeen: true })
    setIntro(false)
    notify('Ton accueil est personnalisé')
  }
  async function updateJourney(changes) {
    if(busy || !journey?.id)return
    setBusy(true);setActionError('')
    try {
      const {data,error}=await supabase.from('journeys').update({...changes,updated_at:new Date().toISOString()})
        .eq('id',journey.id).eq('user_id',user.id).select('*').single()
      if(error)throw error
      onJourneySaved(data)
      setEditingArrival(false);setEditingPlanned(false)
    } catch(e){setActionError(e.message||'Impossible de modifier le voyage.')}
    finally{setBusy(false)}
  }
  const showPinPicker = () => { setDraftPin(pinned); setPicker(true) }
  const secondary = secondaryHomeCards(PIN_CHOICES, pinned, canPinVisa)
  function cardContent(key, large=false) {
    switch(key){
      case 'visa': return <><span className="v2-card-label">{tx("OBJECTIF") + " "}{Number(journey?.visa_number)===2?tx("3e"):tx("2e")}{" " + tx("ANNÉE")}</span><div className="v2-card-number v2-visa-number"><b>{totals?.visaDays ?? (totalsError?'—':'…')}</b><span> / {visaGoal.days}{" " + tx("j")}</span></div>{large&&<small>{tx("{0} jours restants · déclarés via les paies", [visaGoal.days ? Math.max(0,visaGoal.days-(totals?.visaDays||0)) : 0])}</small>}{large&&<div className="v2-progress"><i style={{width:`${visaGoal.days?Math.min(100,100*(totals?.visaDays||0)/visaGoal.days):0}%`}}/></div>}</>
      case 'net': return <><span className="v2-card-label">{tx("NET GAGNÉ")}</span><div className="v2-card-number">{totals?moneyFor(language,totals.net):'…'} <span>AUD</span></div><small>{totals?tx(totals.count===1?"{0} fiche de paie":"{0} fiches de paie", [totals.count]):tx("Chargement des paies…")}</small></>
      case 'saving': return <><span className="v2-card-label">{tx("MA CAGNOTTE")}</span><div className="v2-card-number v2-savings-number"><b>{savings.saved===null?(savingsCurrent?.error?'—':'…'):moneyFor(language,savings.saved)}{savings.savedCurrency!==savings.targetCurrency&&<span> {savings.savedCurrency}</span>}</b><span className="v2-savings-target"> / {savings.target===null?'—':moneyFor(language,savings.target)} {savings.targetCurrency}</span></div>{(large||savingsCurrent?.error)&&<small>{savingsCurrent?.error?tx("Impossible de synchroniser les données."):tx("Paies épargnées")}</small>}</>
      case 'travel': return <><span className="v2-card-label">{tx("MES VOYAGES")}</span><div className="v2-card-number v2-travel-counts"><b>{(places.australia||[]).length} <span>{tx("villes")}</span></b><b>{(places.countries||[]).length} <span>{tx("pays")}</span></b></div>{(places.countries||[]).length>0&&<div className="v2-travel-flags">{[...(places.countries||[])].reverse().filter(p=>countryFlagFromName(p)!=='🌍').slice(0,large?8:4).map(p=><span key={p} role="img" aria-label={localCountryName(p,language)} title={localCountryName(p,language)}>{countryFlagFromName(p)}</span>)}</div>}</>
      default:return null
    }
  }
  const cardIcons = {visa: CalendarDays, net: Wallet, saving: PiggyBank, travel: Globe2}
  const HeroIcon = cardIcons[pinned] || Compass
  const destinations={visa:onOpenWork,net:onOpenWork,saving:onOpenMoney,travel:()=>setScreen('places')}
  function addPlaceValue(value) {
    const entered=String(value || '').trim().replace(/\s+/g,' ')
    const cleaned=placeKind==='countries'?canonicalCountryName(entered,language):entered
    if(!cleaned)return
    if(cleaned.length>100){setPlaceError('100 caractères maximum.');return}
    const field=placeKind==='australia'?'australia':'countries'
    const current=places[field]||[]
    if(current.some(p=>(field==='countries'?canonicalCountryName(p,language):p).toLocaleLowerCase('fr')===cleaned.toLocaleLowerCase('fr'))){setPlaceError('Ce lieu est déjà dans ta liste.');return}
    savePrefs({places:{...places,[field]:[...current,cleaned]}})
    // Fermer explicitement le clavier iOS après l'ajout. Sans blur, Safari
    // peut conserver un viewport réduit et déformer la navigation fixe.
    placeInputRef.current?.blur()
    setNewPlace('');setPlaceError('');setSuggestionsOpen(false);setHighlightedPlace(0)
  }
  function addPlace(e){e.preventDefault();addPlaceValue(newPlace)}
  function onPlaceKeyDown(e) {
    if(e.key==='Escape'){setSuggestionsOpen(false);return}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();setSuggestionsOpen(true)
      setHighlightedPlace(value=>Math.max(0,Math.min(suggestions.length-1,value+(e.key==='ArrowDown'?1:-1))))
    }
    if(e.key==='Enter'&&suggestionsOpen&&suggestions.length){e.preventDefault();addPlaceValue(suggestions[Math.min(highlightedPlace,suggestions.length-1)].name)}
  }
  function removePlace(field, value){const points={...places.mapPoints?.[field]};delete points[value];savePrefs({places:{...places,[field]:(places[field]||[]).filter(p=>p!==value),mapPoints:{...places.mapPoints,[field]:points}}})}

  if(screen==='hours') return <HoursPage user={user} journey={journey} onBack={()=>setScreen('home')}/>
  if(screen==='deadlines') return <Deadlines user={user} journey={journey} onBack={()=>setScreen('home')}/>
  if(screen==='guide') return <BackpackerGuide user={user}/>
  if(screen==='places') return <div className="v2-home v2-places">
    <button className="v2-back" type="button" onClick={onPlacesBack}><ArrowLeft size={19}/>{" " + tx(placesReturn==='money'?"Épargne":"Accueil")}</button>
    <span className="v2-kicker">{tx("TON PARCOURS")}</span><h1>{tx("Mes escales")}</h1><p className="v2-muted">{tx("Les endroits que tu as découverts, sans classement ni compétition.")}</p>
    <div className="v2-place-stats"><div><strong>{(places.australia||[]).length}</strong><small>{tx("villes en Australie")}</small></div><div><strong>{(places.countries||[]).length}</strong><small>{tx("autres pays")}</small></div></div>
    <div className="v2-place-tabs"><button className={placeKind==='australia'?'selected':''} onClick={()=>{setPlaceKind('australia');setNewPlace('');setPlaceError('');setSuggestionsOpen(false);setHighlightedPlace(0)}}>{tx("En Australie")}</button><button className={placeKind==='countries'?'selected':''} onClick={()=>{setPlaceKind('countries');setNewPlace('');setPlaceError('');setSuggestionsOpen(false);setHighlightedPlace(0)}}>{tx("Ailleurs")}</button></div>
    <PlacesMap key={placeKind} places={places} kind={placeKind} onSetPoint={(kind,name,point)=>savePrefs({places:{...places,mapPoints:{...places.mapPoints,[kind]:{...places.mapPoints?.[kind],[name]:point}}}})}/>
    <form onSubmit={addPlace} className="v2-add-place">
      <label htmlFor="v2-new-place">{placeKind==='australia'?tx("Ajouter une ville"):tx("Ajouter un pays")}</label>
      <div className="v3-place-autocomplete" ref={placePickerRef}>
        <div className="v3-place-search-row">
          <input ref={placeInputRef} id="v2-new-place" value={newPlace} maxLength={100} autoComplete="off"
            role="combobox" aria-autocomplete="list" aria-expanded={suggestionsOpen&&suggestions.length>0}
            aria-controls="v3-place-listbox" aria-activedescendant={suggestionsOpen&&suggestions.length?`v3-place-option-${Math.min(highlightedPlace,suggestions.length-1)}`:undefined}
            onFocus={()=>{setSuggestionsOpen(true);setHighlightedPlace(0)}}
            onChange={e=>{setNewPlace(e.target.value);setPlaceError('');setHighlightedPlace(0);setSuggestionsOpen(true)}}
            onKeyDown={onPlaceKeyDown}
            placeholder={placeKind==='australia'?tx("Rechercher Sydney, Cairns, Mareeba…"):tx("Rechercher un pays…")}/>
          <button type="submit" aria-label={tx("Ajouter le lieu saisi")}><Plus size={21}/></button>
        </div>
        {suggestionsOpen && suggestions.length>0 && <div id="v3-place-listbox" className="v3-place-suggestions" role="listbox" aria-label={placeKind==='australia'?tx("Villes australiennes suggérées"):tx("Pays suggérés")}>
          {suggestions.map((item,index)=><button type="button" role="option" aria-selected={index===highlightedPlace}
            id={`v3-place-option-${index}`} key={placeKind==='countries'?item.code:`${item.name}-${item.state}`}
            className={index===highlightedPlace?'is-active':''} onMouseEnter={()=>setHighlightedPlace(index)}
            onMouseDown={e=>e.preventDefault()}
            onTouchStart={e=>{const t=e.touches[0];if(t)optionTouchRef.current={x:t.clientX,y:t.clientY,moved:false}}}
            onTouchMove={e=>{const t=e.touches[0],start=optionTouchRef.current;if(t&&start&&(Math.abs(t.clientX-start.x)>12||Math.abs(t.clientY-start.y)>12))start.moved=true}}
            onTouchCancel={()=>{optionTouchRef.current=null}}
            onTouchEnd={e=>{const gesture=optionTouchRef.current;optionTouchRef.current=null;if(gesture&&!gesture.moved){e.preventDefault();addPlaceValue(item.name)}}}
            onClick={()=>addPlaceValue(item.name)}>
            <span className="v3-place-suggestion-main">{placeKind==='countries'?<span className="v3-country-flag" aria-hidden="true">{flagEmoji(item.code)}</span>:<MapPin size={16} aria-hidden="true"/>}{placeKind==='countries' ? localCountryName(item.name,language) : item.name}</span>
            {placeKind==='australia'&&<small>{item.state}</small>}
          </button>)}
        </div>}
      </div>
      <small className="v3-place-hint">{tx("Choisis une suggestion ou ajoute librement un lieu absent de la liste.")}</small>
      {placeError&&<p role="alert">{tx(placeError)}</p>}
    </form>
    <div className="v2-place-list">{(places[placeKind]||[]).length===0?<p className="v2-muted">{tx("Aucune escale enregistrée pour l'instant.")}</p>:(places[placeKind]||[]).map((p,i)=><div key={`${p}-${i}`}><span>{placeKind==='countries'?<span className="v3-country-flag" aria-hidden="true">{countryFlagFromName(p)}</span>:<MapPin size={18}/>} {placeKind==='countries' ? localCountryName(p,language) : p}</span><button onClick={()=>removePlace(placeKind,p)} aria-label={tx("Supprimer {0}", [placeKind==='countries' ? localCountryName(p,language) : p])}><X size={17}/></button></div>)}</div>
    {prefsError&&<p className="v2-sync-notice" role="status">{tx(prefsError)}</p>}
  </div>

  return <div className="v2-home">
    <div className="v2-greeting">{!arrived&&<span className="v2-kicker">{tx("TON GRAND DÉPART")}</span>}<h1>{tx("Salut,") + " "}{name} <LogoMark value={logoChoice} className="whv-greeting-mark"/></h1><p>{arrived?tx("Ton aventure avance. Voilà l’essentiel."):tx("L’aventure approche. Prépare-toi à décoller.")}</p></div>

    {!arrived ? <>
      <section className="v2-hero v2-countdown whv-decorated-hero"><Plane className="whv-hero-watermark" aria-hidden="true" strokeWidth={1.15}/><span className="v2-card-label">{tx("LE GRAND DÉPART")}</span><div className="v2-count-number">{dayDiff(journey?.planned_arrival)>0?tx("J-{0}", [dayDiff(journey.planned_arrival)]):dayDiff(journey?.planned_arrival)===0?tx("Jour J"):dayDiff(journey?.planned_arrival)<0?tx("Départ prévu"):tx("À venir")}</div><p>{journey?.planned_arrival?tx("Arrivée prévue le {0}", [displayDateFor(language,journey.planned_arrival)]):tx("Choisis une date pour activer ton décompte.")}</p><button className="v2-hero-link" onClick={()=>setEditingPlanned(v=>!v)}><CalendarDays size={17}/> {journey?.planned_arrival?tx("Modifier ma date"):tx("Définir ma date")}</button></section>
      {editingPlanned&&<form className="v2-edit-date" onSubmit={e=>{e.preventDefault();updateJourney({planned_arrival:plannedDate})}}><label>{tx("Date d’arrivée prévue")}</label><input type="date" value={plannedDate} onChange={e=>setPlannedDate(e.target.value)} required/><button type="submit" disabled={busy}>{tx("Enregistrer")}</button></form>}
      <section className="v2-pre-arrival-status"><h2>{tx("Où j’en suis")}</h2><div className="v2-status-grid"><button className={visaReceived?'done':''} disabled={visaReceived||busy} onClick={()=>updateJourney({visa_status:'granted'})}><CheckCircle2 size={21}/><strong>{tx("Visa reçu")}</strong><small>{visaReceived?tx("Confirmé"):tx("Appuyer pour confirmer")}</small></button><button className={arrived?'done':''} onClick={()=>setEditingArrival(true)}><MapPin size={21}/><strong>{tx("Je suis arrivé")}</strong><small>{tx("Confirmer mon arrivée")}</small></button></div></section>
    </> : <>
      <section key={pinned} className="v2-hero v2-pin-hero whv-decorated-hero" aria-label={tx("Ton bloc principal")}><HeroIcon className="whv-hero-watermark" aria-hidden="true" strokeWidth={1.15}/><div className="v2-pin-content">{cardContent(pinned,true)}</div><button className="v2-hero-link" onClick={destinations[pinned]}> {pinned==='visa'?tx("Voir mon suivi Travail"):pinned==='net'?tx("Voir mes fiches de paie"):pinned==='travel'?tx("Voir mes escales"):tx("Ouvrir mon épargne")} <ArrowRight size={18}/></button></section>
      <div className="v2-secondary-grid">{secondary.map(([key,label])=>{
        const CardIcon = cardIcons[key]
        return <LongPressCard key={key} className={`v2-secondary-card v2-secondary-${key}`} label={label} onOpen={destinations[key]} onPin={()=>pin(key)}>
          <CardIcon className="v2-secondary-watermark" strokeWidth={1.35} aria-hidden="true" focusable="false"/>
          {cardContent(key)}
        </LongPressCard>
      })}</div>
      <div className="v2-customize"><button onClick={showPinPicker}>{tx("Modifier")}</button></div>
    </>}

    {editingArrival&&<div className="v2-sheet-layer" role="presentation" onClick={()=>setEditingArrival(false)}><form className="v2-sheet" role="dialog" aria-modal="true" aria-label={tx("Confirmer ton arrivée")} onClick={e=>e.stopPropagation()} onSubmit={e=>{e.preventDefault();if(arrivalDate>today()){setActionError('La date ne peut pas être dans le futur.');return}updateJourney({visa_status:'active',actual_arrival:arrivalDate})}}><button className="v2-sheet-close" type="button" onClick={()=>setEditingArrival(false)} aria-label={tx("Fermer")}><X size={20}/></button><span className="v2-kicker">{tx("MON ARRIVÉE")}</span><h2>{tx("Bienvenue en Australie")}</h2><p>{tx("Confirme la date réelle de ton arrivée.")}</p><label>{tx("Date réelle")}</label><input type="date" max={today()} value={arrivalDate} onChange={e=>setArrivalDate(e.target.value)} required/><button className="v2-primary" disabled={busy} type="submit">{tx("Confirmer mon arrivée")}</button></form></div>}

    <button className="btn primary full whv-add-hours" type="button" onClick={()=>setScreen('hours')}><Plus size={20}/>{tx("Ajouter des heures travaillées")}</button>

    <ChecklistSheet items={CHECKLIST} checked={checked} arrived={arrived} complete={allDone}
      onToggle={id=>savePrefs({checklist:checked.includes(id)?checked.filter(x=>x!==id):[...checked,id]})}
      onReset={()=>savePrefs({checklist:[],checklistHidden:false})}/>

    <button className="btn outline full" type="button" onClick={()=>setScreen('guide')}><Compass size={20}/> {tx("Guide pratique")} <ChevronRight size={18}/></button>
    <button className="btn outline full" type="button" onClick={()=>setScreen('deadlines')}><CalendarDays size={20}/> {tx("Mes échéances importantes")} <ChevronRight size={18}/></button>
    {actionError&&<p className="v2-error" role="alert">{tx(actionError)}</p>}{prefsError&&<p className="v2-sync-notice" role="status">{tx(prefsError)}</p>}

    {(intro||picker)&&<div className="v2-sheet-layer" role="presentation" onClick={()=>{if(picker)setPicker(false)}}><div className="v2-sheet v2-pin-sheet" role="dialog" aria-modal="true" aria-label={tx("Personnaliser ton accueil")} onClick={e=>e.stopPropagation()}><div className="v2-sheet-handle"/><span className="v2-spark"><LogoMark value={logoChoice} size={32}/></span>{intro&&<span className="v2-kicker">{tx("TON ÉCRAN, À TA FAÇON")}</span>}<h2>{intro?tx("Épingle ce qui compte"):tx("Choisis ton bloc principal")}</h2>{intro&&<p>{tx("D’après tes réponses au questionnaire, on t’a proposé ce bloc. Tu peux le modifier maintenant.")}</p>}{visaGoal.days!=null&&<label className="whv-show-visa"><input type="checkbox" checked={canPinVisa} onChange={e=>savePrefs({showVisa:e.target.checked})}/>{tx('Afficher le compteur de jours visa')}</label>}<div className="v2-pin-options">{PIN_CHOICES.filter(([key])=>key!=='visa'||canPinVisa).map(([key,label,desc])=><button key={key} className={(draftPin||pinned)===key?'active':''} onClick={()=>setDraftPin(key)}><span className="v2-radio">{(draftPin||pinned)===key&&<Check size={16}/>}</span><span><strong>{tx(label)}</strong><small>{tx(desc)}</small></span></button>)}</div><div className="v2-pin-tip">{tx("Maintiens une carte") + " "}<b>{tx("2 secondes")}</b>{" " + tx("pour l’épingler")}</div>{intro&&<button className="v2-primary" onClick={()=>finishIntro(draftPin||pinned)}>{tx("C’est parti")}</button>}{picker&&<button className="v2-primary" onClick={()=>{pin(draftPin||pinned);setPicker(false)}}>{tx("Enregistrer mon choix")}</button>}</div></div>}
    {toast&&<div className="v2-toast" role="status">{tx(toast)}</div>}
  </div>
}
