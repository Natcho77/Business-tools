import PageHeading from './PageHeading.jsx'
import JournalShortcutPrompt from './JournalShortcutPrompt.jsx'
import { APPLE_SHORTCUT_NAME } from './journalShortcutPrompt.js'
import { localeFor } from './i18n/core.js'
import { useLanguage } from './i18n/LanguageProvider.jsx'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  BookHeart, BriefcaseBusiness, CalendarDays, Camera, Check, ChevronDown,
  ImagePlus, MapPin, Pencil, Plus, Share2, Trash2, X,
} from 'lucide-react'
import { supabase } from './supabase'

// WHV Mate v0.1.16 - Journal avec passerelle vers l'action native Raccourcis > Journal > Créer une entrée.
// Le transfert doit être confirmé sur l'iPhone ; ce code ne prétend pas écrire directement dans Journal Apple.
const INITIAL = {
  title: '', description: '', event_type: 'work', event_date: '', event_end_date: '',
  location_name: '', location_city: '', location_state: '', employer_id: '',
}
const LABELS = { work: 'Travail', travel: 'Voyage', holiday: 'Vacances', meeting: 'Rencontre', milestone: 'Moment important', other: 'Autre' }
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
const MAX_FILE_SIZE = 20 * 1024 * 1024
const APPLE_SHORTCUT_BASE = `shortcuts://run-shortcut?name=${encodeURIComponent(APPLE_SHORTCUT_NAME)}&input=text&text=`
const formatDateFor = (language,iso) => iso ? new Date(`${iso}T12:00:00`).toLocaleDateString(localeFor(language), { day: 'numeric', month: 'long', year: 'numeric' }) : '—'
const extension = file => (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
const mime = file => file.type || ({ jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif' }[extension(file)] || '')

export default function JournalModule({ user, journey }) {
  const {text: tx, language} = useLanguage()

  const [events, setEvents] = useState([])
  const [media, setMedia] = useState([])
  const [photos, setPhotos] = useState({})
  const [employers, setEmployers] = useState([])
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(INITIAL)
  const [files, setFiles] = useState([])
  const [expandedId, setExpandedId] = useState(null)
  const [appleExport, setAppleExport] = useState(null)

  const load = useCallback(async () => {
    if (!user?.id || !journey?.id) return
    setLoading(true)
    try {
      const [ev, em, m] = await Promise.all([
        supabase.from('journal_events')
          .select('id,journey_id,title,description,event_type,event_date,event_end_date,location_name,location_city,location_state,employer_id,created_at')
          .eq('user_id', user.id).eq('journey_id', journey.id).order('event_date', { ascending: false }),
        supabase.from('employers').select('id,display_name').eq('user_id', user.id).order('display_name'),
        supabase.from('journal_media').select('id,event_id,storage_path,original_filename,sort_order,is_cover')
          .eq('user_id', user.id).order('sort_order'),
      ])
      for (const res of [ev, em, m]) if (res.error) throw res.error
      setEvents(ev.data || [])
      setEmployers(em.data || [])
      const ownMedia = m.data || []
      setMedia(ownMedia)
      if (ownMedia.length) {
        const { data, error: signedError } = await supabase.storage.from('whv-private')
          .createSignedUrls(ownMedia.map(item => item.storage_path), 60 * 60 * 6)
        if (signedError) throw signedError
        const next = {}
        ;(data || []).forEach((item, idx) => { if (item.signedUrl) next[ownMedia[idx].id] = item.signedUrl })
        setPhotos(next)
      } else setPhotos({})
    } catch (err) { setError(`Impossible de charger le journal : ${err.message || 'erreur inconnue'}`) }
    finally { setLoading(false) }
  }, [user?.id, journey?.id])
  useEffect(() => { void load() }, [load])

  const employerName = useCallback(id => employers.find(e => e.id === id)?.display_name || '', [employers])
  const eventPhotos = useMemo(() => media.reduce((map, item) => {
    ;(map[item.event_id] ||= []).push(item)
    return map
  }, {}), [media])
  function beginAdd() {
    setAppleExport(null)
    setEditingId(null); setForm({ ...INITIAL }); setFiles([]); setError(''); setMessage(''); setFormOpen(true)
  }
  function beginEdit(event) {
    setAppleExport(null)
    setEditingId(event.id)
    setForm({
      title: event.title || '', description: event.description || '', event_type: event.event_type || 'other',
      event_date: event.event_date || '', event_end_date: event.event_end_date || '',
      location_name: event.location_name || '', location_city: event.location_city || '',
      location_state: event.location_state || '', employer_id: event.employer_id || '',
    })
    setFiles([]); setError(''); setMessage(''); setFormOpen(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function closeForm() { setFormOpen(false); setEditingId(null); setFiles([]) }
  function set(field, value) { setForm(prev => ({ ...prev, [field]: value })) }
  function chooseFiles(e) {
    const selection = Array.from(e.target.files || [])
    e.target.value = ''
    if (!selection.length) return
    const picked = selection.filter(f => ACCEPTED.includes(mime(f)) && f.size <= MAX_FILE_SIZE)
    if (picked.length !== selection.length) setError('Certains fichiers ont été ignorés : formats JPEG, PNG, WebP, HEIC uniquement, 20 Mo maximum par photo.')
    setFiles(old => [...old, ...picked].slice(0, 8))
  }
  async function verifyUser() {
    const { data, error: authError } = await supabase.auth.getUser()
    if (authError || data?.user?.id !== user?.id) throw new Error('Session expirée. Reconnecte-toi.')
  }
  async function save(e) {
    e.preventDefault()
    setError(''); setMessage('')
    if (!form.title.trim() || !form.event_date) { setError('Indique un titre et une date pour ton souvenir.'); return }
    if (form.event_end_date && form.event_end_date < form.event_date) { setError('La date de fin doit être après le début.'); return }
    if (form.event_type === 'work' && form.employer_id && !employers.some(em => em.id === form.employer_id)) { setError('Employeur non reconnu.'); return }
    const existingPhotos = editingId ? (eventPhotos[editingId] || []).length : 0
    if (existingPhotos + files.length > 8) { setError('Maximum 8 photos par souvenir.'); return }
    setBusy(true)
    let savedEventId = editingId
    let savedEvent = false
    let uploadedCount = 0
    try {
      await verifyUser()
      const data = {
        user_id: user.id, journey_id: journey.id,
        title: form.title.trim(), description: form.description.trim() || null,
        event_type: form.event_type, event_date: form.event_date,
        event_end_date: form.event_end_date || null,
        location_name: form.location_name.trim() || null,
        location_city: form.location_city.trim() || null,
        location_state: form.location_state.trim() || null,
        employer_id: form.event_type === 'work' ? (form.employer_id || null) : null,
      }
      const query = editingId
        ? supabase.from('journal_events').update(data).eq('id', editingId).eq('user_id', user.id)
        : supabase.from('journal_events').insert(data)
      const result = await query.select('id').single()
      if (result.error) throw result.error
      savedEventId = result.data.id
      savedEvent = true
      for (const file of files) {
        const path = `${user.id}/journal/${savedEventId}/${crypto.randomUUID()}.${extension(file)}`
        const { error: uploadError } = await supabase.storage.from('whv-private')
          .upload(path, file, { contentType: mime(file), upsert: false })
        if (uploadError) throw uploadError
        const { error: metaError } = await supabase.from('journal_media').insert({
          user_id: user.id, event_id: savedEventId, storage_path: path,
          original_filename: file.name, mime_type: mime(file), file_size_bytes: file.size,
          is_cover: existingPhotos + uploadedCount === 0,
          sort_order: existingPhotos + uploadedCount,
        })
        if (metaError) {
          await supabase.storage.from('whv-private').remove([path])
          throw metaError
        }
        uploadedCount++
      }
      closeForm()
      setMessage(editingId ? 'Souvenir mis à jour.' : 'Souvenir ajouté à ton journal.')
      await load()
    } catch (err) {
      setError(savedEvent
        ? `Le souvenir est enregistré, mais l'ajout des photos s'est arrêté (${uploadedCount} photo(s) ajoutée(s)). ${err.message}`
        : `Enregistrement impossible : ${err.message}`)
      if (savedEvent) {
        // Reprendre en modification pour ne jamais dupliquer le souvenir en cas d'échec partiel.
        setEditingId(savedEventId)
        setFiles(old => old.slice(uploadedCount))
        await load()
      }
    } finally { setBusy(false) }
  }
  async function removePhoto(photo) {
    if (!window.confirm(tx("Supprimer cette photo de ton journal ?"))) return
    setBusy(true); setError('')
    try {
      await verifyUser()
      const { error: delError } = await supabase.from('journal_media').delete()
        .eq('id', photo.id).eq('user_id', user.id)
      if (delError) throw delError
      const { error: storageError } = await supabase.storage.from('whv-private').remove([photo.storage_path])
      if (storageError) setError(`Photo retirée du journal, mais fichier à nettoyer : ${storageError.message}`)
      await load()
    } catch (err) { setError(`Suppression impossible : ${err.message}`) }
    finally { setBusy(false) }
  }
  async function removeEvent(event) {
    if (!window.confirm(tx("Supprimer définitivement « {0} » et ses photos ?",[event.title]))) return
    setBusy(true); setError(''); setMessage('')
    try {
      await verifyUser()
      const paths = (eventPhotos[event.id] || []).map(p => p.storage_path)
      const { error: delError } = await supabase.from('journal_events').delete()
        .eq('id', event.id).eq('user_id', user.id)
      if (delError) throw delError
      if (paths.length) {
        const { error: storageError } = await supabase.storage.from('whv-private').remove(paths)
        if (storageError) setError(`Souvenir supprimé ; certains fichiers doivent être nettoyés : ${storageError.message}`)
      }
      setMessage('Souvenir supprimé.'); await load()
    } catch (err) { setError(`Suppression impossible : ${err.message}`) }
    finally { setBusy(false) }
  }
  // Prépare un pont vers Raccourcis Apple. L'utilisateur doit installer une fois
  // un raccourci nommé « WHV Mate Journal » (voir le guide inclus dans le dépôt).
  // Les URLs des photos sont signées pendant dix minutes : pas de bucket public.
  async function prepareAppleJournal(event) {
    setAppleExport(null)
    setError('')
    setMessage('')
    setBusy(true)
    try {
      await verifyUser()
      const eventImages = eventPhotos[event.id] || []
      let photoUrls = []
      if (eventImages.length) {
        const { data: signed, error: signedError } = await supabase.storage.from('whv-private')
          .createSignedUrls(eventImages.map(photo => photo.storage_path), 600)
        if (signedError) throw signedError
        photoUrls = (signed || []).map(entry => entry?.signedUrl)
        if (photoUrls.length !== eventImages.length || photoUrls.some(url => !url)) {
          throw new Error('Impossible de préparer toutes les photos. Réessaie depuis le Journal.')
        }
      }
      const places = [event.location_name, event.location_city, event.location_state].filter(Boolean).join(' · ')
      const markdown = [
        event.description || '',
        event.event_end_date ? tx("Période : {0} – {1}",[formatDateFor(language,event.event_date),formatDateFor(language,event.event_end_date)]) : '',
        places ? `Lieu : ${places}` : '',
        event.employer_id ? tx("Employeur : {0}",[employerName(event.employer_id)]) : '',
      ].filter(Boolean).join('\n\n') || event.title
      // Midi local protège la date calendaire lors de sa conversion dans Raccourcis.
      // Le raccourci doit affecter explicitement cette date à « Date de l'entrée ».
      const payload = {
        schema: 'whv-mate-journal-v1',
        title: event.title,
        date: `${event.event_date}T12:00:00`,
        markdown,
        photo_urls: photoUrls,
      }
      const shortcutUrl = APPLE_SHORTCUT_BASE + encodeURIComponent(JSON.stringify(payload))
      const { error: logError } = await supabase.from('journal_exports').insert({
        user_id: user.id, event_id: event.id,
        export_destination: 'apple_journal', export_status: 'requested',
        exported_event_date: event.event_date, include_photos: photoUrls.length > 0,
      })
      if (logError) {
        // Ne pas bloquer la création de l'entrée si seul le journal des exports échoue.
        console.warn('WHV Mate: historique d’export non enregistré', logError.message)
      }
      setAppleExport({ eventId: event.id, preparedAt: Date.now(), photoCount: photoUrls.length, url: shortcutUrl })
      setMessage('Souvenir et photos préparés. Lance le raccourci Apple puis vérifie l’entrée créée dans Journal.')
    } catch (err) {
      setError(`Export Journal Apple impossible : ${err?.message || 'erreur inconnue'}`)
    } finally {
      setBusy(false)
    }
  }
  async function shareEvent(event) {
    const text = [event.title, formatDateFor(language,event.event_date),
      event.event_end_date ? tx("Jusqu'au {0}",[formatDateFor(language,event.event_end_date)]) : '',
      employerName(event.employer_id), [event.location_name, event.location_city, event.location_state].filter(Boolean).join(', '),
      '', event.description || ''].filter(Boolean).join('\n')
    try {
      if (navigator.share) await navigator.share({ title: event.title, text })
      else { await navigator.clipboard.writeText(text); setMessage('Souvenir copié. Tu peux le coller dans Journal Apple.') }
    } catch (err) { if (err.name !== 'AbortError') setError(`Partage indisponible : ${err.message}`) }
  }

  return <section className="journal-screen whv-primary-screen">
    <PageHeading eyebrow={tx("JOURNAL DE VOYAGE")} title={tx("Mes souvenirs")} description={!loading&&!error&&events.length===0 ? tx("Les gens, les endroits et les moments que tu veux garder.") : null}/>
    <div className="journal-topline"><span><BookHeart size={18}/>{tx(events.length===1?"{0} souvenir":"{0} souvenirs",[events.length])}</span><button type="button" className="btn primary" onClick={formOpen ? closeForm : beginAdd}>{formOpen ? <X size={18}/> : <Plus size={18}/>} {formOpen ? tx("Fermer") : tx("Ajouter")}</button></div>
    {error && <div className="alert error" role="alert">{tx(error)}</div>}
    {message && <div className="journal-message" role="status"><Check size={17}/>{tx(message)}</div>}
    {formOpen && <form className="journal-form" onSubmit={save}>
      <div className="journal-form-head"><h2>{editingId ? tx("Modifier mon souvenir") : tx("Nouveau souvenir")}</h2><button className="journal-close" type="button" aria-label={tx("Fermer le formulaire")} onClick={closeForm}><X size={19}/></button></div>
      <label className="journal-field"><span>{tx("Titre")}</span><input required maxLength={160} placeholder={tx("Deux semaines chez John…")} value={form.title} onChange={e => set('title', e.target.value)}/></label>
      <div className="journal-two">
        <label className="journal-field"><span>{tx("Type d'expérience")}</span><select value={form.event_type} onChange={e => set('event_type', e.target.value)}>{Object.entries(LABELS).map(([value,label]) => <option value={value} key={value}>{tx(label)}</option>)}</select></label>
        <label className="journal-field"><span>{tx("Date du souvenir")}</span><input type="date" required value={form.event_date} onChange={e => set('event_date', e.target.value)}/></label>
      </div>
      <label className="journal-field"><span>{tx("Fin (facultatif)")}</span><input type="date" min={form.event_date || undefined} value={form.event_end_date} onChange={e => set('event_end_date', e.target.value)}/></label>
      {form.event_type === 'work' && <label className="journal-field"><span>{tx("Employeur associé (facultatif)")}</span>
        <select value={form.employer_id} onChange={e => set('employer_id', e.target.value)}>
          <option value="">{tx("Pas d'employeur associé")}</option>
          {employers.map(em => <option value={em.id} key={em.id}>{em.display_name}</option>)}
        </select>
        <small>{tx("Les employeurs déjà enregistrés dans Travail sont disponibles ici.")}</small>
      </label>}
      <div className="journal-two">
        <label className="journal-field"><span>{tx("Lieu / ferme")}</span><input placeholder={tx("Ferme de John")} value={form.location_name} onChange={e => set('location_name', e.target.value)} maxLength={180}/></label>
        <label className="journal-field"><span>{tx("Ville ou région")}</span><input placeholder="Queensland" value={form.location_city} onChange={e => set('location_city', e.target.value)} maxLength={140}/></label>
      </div>
      <label className="journal-field"><span>{tx("Mon souvenir")}</span><textarea rows={5} value={form.description} onChange={e => set('description', e.target.value)} placeholder={tx("Ce que tu veux retenir de cette expérience, les personnes rencontrées…")}/></label>
      <label className="journal-photo-picker"><ImagePlus size={20}/><span><strong>{tx("Ajouter des photos")}</strong><small>{tx("Depuis l'appareil photo ou la photothèque · 8 maximum")}</small></span>
        <input type="file" accept="image/*,.heic,.heif" multiple onChange={chooseFiles} disabled={busy}/>
      </label>
      {files.length > 0 && <div className="journal-pending-photos">{files.map((f, i) => <span key={`${f.name}-${i}`}><Camera size={13}/>{f.name}<button type="button" aria-label={tx("Retirer {0}", [f.name])} onClick={() => setFiles(prev => prev.filter((_, index) => index !== i))}><X size={13}/></button></span>)}</div>}
      {editingId && (eventPhotos[editingId] || []).length > 0 && <div className="journal-current-photos"><span className="journal-subtitle">{tx("Photos déjà enregistrées")}</span><div className="journal-photos-grid">{(eventPhotos[editingId] || []).map(p => <div className="journal-thumb" key={p.id}>{photos[p.id] && <img src={photos[p.id]} alt={p.original_filename || tx("Photo du souvenir")}/>}<button type="button" aria-label={tx("Supprimer cette photo")} disabled={busy} onClick={() => removePhoto(p)}><X size={14}/></button></div>)}</div></div>}
      <button className="btn primary full" type="submit" disabled={busy}>{busy ? tx("Enregistrement…") : editingId ? tx("Enregistrer les modifications") : tx("Garder ce souvenir")} <Check size={18}/></button>
    </form>}
    <details className="journal-shortcut-setup">
      <summary>{tx("Configurer l’export Journal Apple (une fois)")}</summary>
      <JournalShortcutPrompt/>
      <details className="journal-shortcut-manual">
        <summary>{tx('Configuration manuelle')}</summary>
      <p>{tx("Sur iPhone, crée un raccourci nommé") + " "}<strong>WHV Mate Journal</strong>{" " + tx("dans l’app Raccourcis. Il doit lire les données reçues depuis WHV Mate puis utiliser l’action Journal → Créer une entrée avec le titre, le texte, la date et les photos.")}</p>
      <ol>
        <li>{tx("Action « Obtenir le dictionnaire à partir de l’entrée » appliquée à « Entrée du raccourci » (texte JSON transmis depuis WHV Mate).")}</li>
        <li>{tx("Extrais les clés") + " "}<code>title</code>, <code>markdown</code>, <code>date</code>{" " + tx("et") + " "}<code>photo_urls</code>{" " + tx("du dictionnaire.")}</li>
        <li>{tx("Convertis") + " "}<code>date</code>{" " + tx("avec « Obtenir les dates de l’entrée ».")}</li>
        <li>{tx("Pour chaque lien dans") + " "}<code>photo_urls</code>{" " + tx(": « Obtenir le contenu de l’URL », puis ajouter le résultat à une variable « Photos ».")}</li>
        <li>{tx("Action « Journal → Créer une entrée » : renseigne Titre, Texte, Date de l’entrée et Médias avec ces variables.")}</li>
      </ol>
      </details>
      <p>{tx("Le bouton « Journal Apple » prépare les données, puis « Ouvrir Raccourcis Apple » lance ce raccourci. Les liens photos expirent après 10 minutes ; vérifie ensuite l’entrée dans Journal pour éviter les doublons.")}</p>
    </details>
    {loading ? <div className="journal-empty">{tx("Chargement de tes souvenirs…")}</div> : events.length === 0 ?
      <div className="journal-empty"><BookHeart size={28}/><strong>{tx("Ton journal commence ici.")}</strong><p>{tx("Ajoute une première expérience, des photos et des souvenirs de ton séjour.")}</p></div> :
      <div className="journal-list">{events.map(event => {
        const images = eventPhotos[event.id] || []
        const cover = images.find(i => i.is_cover && photos[i.id]) || images.find(i => photos[i.id])
        const expanded = expandedId === event.id
        return <article className="journal-card" key={event.id}>
          {cover && <button type="button" className="journal-cover" onClick={() => setExpandedId(expanded ? null : event.id)} aria-label={tx("Afficher {0}", [event.title])}><img src={photos[cover.id]} alt={event.title}/></button>}
          <div className="journal-card-body">
            <div className="journal-card-top"><span>{tx(LABELS[event.event_type] || 'Souvenir')}</span><small>{formatDateFor(language,event.event_date)}</small></div>
            <h2>{event.title}</h2>
            {event.employer_id && <p className="journal-card-line"><BriefcaseBusiness size={15}/>{employerName(event.employer_id)}</p>}
            {(event.location_name || event.location_city || event.location_state) && <p className="journal-card-line"><MapPin size={15}/>{[event.location_name, event.location_city, event.location_state].filter(Boolean).join(' · ')}</p>}
            {event.description && <p className={expanded ? 'journal-description' : 'journal-description journal-clamp'}>{event.description}</p>}
            {expanded && <>
              {event.event_end_date && <p className="journal-card-line"><CalendarDays size={15}/>{tx("Jusqu'au") + " "}{formatDateFor(language,event.event_end_date)}</p>}
              {images.length > 0 && <div className="journal-photos-grid">{images.map(photo => photos[photo.id] && <a href={photos[photo.id]} target="_blank" rel="noopener noreferrer" key={photo.id} className="journal-thumb"><img src={photos[photo.id]} alt={photo.original_filename || event.title}/></a>)}</div>}
            </>}
            <div className="journal-actions">
              <button type="button" onClick={() => setExpandedId(expanded ? null : event.id)}><ChevronDown size={15}/>{expanded ? tx("Réduire") : tx("Voir")}</button>
              <button type="button" onClick={() => beginEdit(event)}><Pencil size={15}/>{tx("Modifier")}</button>
              <button type="button" disabled={busy} onClick={() => prepareAppleJournal(event)}><BookHeart size={15}/>{tx("Journal Apple")}</button>
              <button type="button" onClick={() => shareEvent(event)}><Share2 size={15}/>{tx("Partager")}</button>
              <button type="button" className="journal-danger" disabled={busy} onClick={() => removeEvent(event)}><Trash2 size={15}/>{tx("Supprimer")}</button>
            </div>
            {appleExport?.eventId === event.id && <div className="journal-shortcut-ready">
              <span>{tx("Prêt pour Journal Apple ·") + " "}{tx(appleExport.photoCount===1?"{0} photo":"{0} photos",[appleExport.photoCount])}</span>
              <a href={appleExport.url} onClick={e => {
                if (Date.now() - appleExport.preparedAt > 9 * 60 * 1000) {
                  e.preventDefault()
                  setAppleExport(null)
                  setError('Les liens photos ont expiré. Prépare à nouveau l’export.')
                }
              }}>{tx("Ouvrir Raccourcis Apple")}</a>
            </div>}
          </div>
        </article>
      })}</div>}

  </section>
}
