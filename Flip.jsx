import React, {useEffect, useRef, useState} from 'react'
import {ChevronUp, ChevronDown, X, Bookmark, Play, Shuffle} from 'lucide-react'
import './flip.css'

export function useCatalog(base, file, bundled) {
  const [items, setItems] = useState(bundled)
  useEffect(() => {
    const abort = new AbortController()
    async function refresh() {
      try {
        const res = await fetch(base + file, {signal:abort.signal, cache:'no-cache'})
        if (!res.ok) return
        const data = await res.json()
        if (!Array.isArray(data) || !data.length) return
        const unique = new Map()
        const video = file === 'videos.json'
        for (const t of data) {
          if (!t?.reader || !t.title || !t.path || (video && !(t.poster && t.id))) continue
          unique.set(video ? t.id : t.path, t)
        }
        if (unique.size >= bundled.length) setItems([...unique.values()])
      } catch { /* The bundled catalog also works offline. */ }
    }
    refresh()
    const timer = setInterval(refresh, 900000)
    return () => {abort.abort(); clearInterval(timer)}
  }, [base,file,bundled])
  return items
}

function mix(items) {
  const seq = [...items]
  for (let i = seq.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i+1))
    ;[seq[i],seq[j]] = [seq[j],seq[i]]
  }
  for (let i = 1; i < seq.length; i++) {
    if (seq[i].reader !== seq[i-1].reader) continue
    let j = i+1
    while (j < seq.length && seq[j].reader === seq[i-1].reader) j++
    if (j < seq.length) [seq[i],seq[j]] = [seq[j],seq[i]]
  }
  return seq
}

function Slide({item, active, base, advance, pinned, toggle, muted}) {
  const ref = useRef(null)
  const [status, setStatus] = useState('')
  useEffect(() => {
    const v = ref.current
    if (!active) { v.pause(); return }
    setStatus('')
    v.muted = muted.current
    let live = true
    v.play().catch(err => {
      if (live && err.name !== 'AbortError') setStatus(err.name === 'NotAllowedError' ? 'tap' : 'failed')
    })
    const hidden = () => {if(document.hidden) v.pause()}
    document.addEventListener('visibilitychange',hidden)
    return () => {
      live = false
      document.removeEventListener('visibilitychange', hidden)
      v.pause()
    }
  }, [active,item.id])
  const url = path => base + path.split('/').map(encodeURIComponent).join('/')
  return <div className="flipSlide" aria-hidden={!active} inert={!active}>
    <div className="screen">
      <video ref={ref} src={url(item.path)} poster={url(item.poster)} playsInline
        controls={active} preload={active?'auto':'metadata'}
        onVolumeChange={e=>{if(active) muted.current=e.currentTarget.muted}}
        onPlaying={e=>active?setStatus(''):e.currentTarget.pause()}
        onEnded={()=>active && advance()} onError={()=>active && setStatus('failed')} />
      {active && status==='tap' && <button className="tapPlay" onClick={()=>ref.current.play().catch(()=>setStatus('failed'))}><Play/> تشغيل</button>}
      {active && status==='failed' && <div className="tapPlay" role="alert">تعذّر تحميل المقطع
        <button onClick={()=>{setStatus('');ref.current.load();ref.current.play().catch(()=>setStatus('failed'))}}>إعادة المحاولة</button></div>}
    </div>
    <div className="flipInfo"><div><h2>{item.title}</h2><p>{item.reader}</p></div>
      <button aria-label="حفظ المرئية" aria-pressed={pinned} onClick={toggle}><Bookmark fill={pinned?'currentColor':'none'}/></button>
    </div>
  </div>
}

export default function Flip({videos,base,close}) {
  const [deck,setDeck] = useState(()=>mix(videos))
  const [at,setAt] = useState(0)
  const [pins,setPins] = useState(()=>{try{return new Set(JSON.parse(localStorage.sakinaClips || '[]'))}catch{return new Set()}})
  const [pinnedOnly,setPinnedOnly] = useState(false)
  const rail = useRef(null), dialog = useRef(null), muted = useRef(false)
  const go = i => {
    const el=rail.current
    el.scrollTo({top:el.clientHeight*Math.min(deck.length-1,Math.max(0,i)),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  }
  useEffect(()=>{
    const modal=dialog.current
    modal.showModal()
    const resize=()=>{const el=rail.current; el.scrollTop=Number(el.dataset.current)*el.clientHeight}
    window.addEventListener('resize',resize)
    return ()=>{modal.close();window.removeEventListener('resize',resize)}
  },[])
  function toggle(id) {
    const next=new Set(pins)
    if(next.has(id)) {
      next.delete(id)
      if (pinnedOnly) {
        const remaining = deck.filter(t=>t.id!==id)
        if (!remaining.length) remix(false)
        else {
          setDeck(remaining)
          setAt(Math.min(remaining.length-1,at))
        }
      }
    }
    else next.add(id)
    setPins(next)
    try {localStorage.sakinaClips=JSON.stringify([...next])} catch {}
  }
  function remix(saved = pinnedOnly) {
    const queue = saved ? videos.filter(t=>pins.has(t.id)) : videos
    setPinnedOnly(saved && queue.length>0)
    setDeck(mix(queue.length ? queue : videos))
    setAt(0)
    rail.current.scrollTop=0
  }
  return <dialog className="flip" ref={dialog} aria-label="تقليب المرئيات" onCancel={e=>{e.preventDefault();close()}}
    onKeyDown={e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();go(at+(e.key==='ArrowDown'?1:-1))}}}>
    <div className="flipBase">
      <div className="flipTop"><button onClick={close} aria-label="إغلاق التقليب"><X/></button>
        <strong>التقليب</strong><span dir="ltr">{at+1} / {deck.length}</span>
        <button aria-label="عرض المحفوظات" aria-pressed={pinnedOnly} disabled={!pins.size && !pinnedOnly} onClick={()=>remix(!pinnedOnly)}><Bookmark/></button>
        <button onClick={()=>remix()} aria-label="تغيير الترتيب"><Shuffle/></button></div>
      <div className="flipRail" data-current={at} ref={rail} onScroll={e=>{
        const el=e.currentTarget
        if(el.clientHeight) setAt(Math.max(0,Math.min(deck.length-1,Math.round(el.scrollTop/el.clientHeight))))
      }}>
        {deck.map((t,i)=><div className="flipSlot" key={t.id}>
          {Math.abs(i-at)<=1 && <Slide item={t} active={i===at} base={base} muted={muted}
             advance={()=>go(i+1)} pinned={pins.has(t.id)} toggle={()=>toggle(t.id)}/>}
        </div>)}
      </div>
      <div className="flipSteps"><button disabled={!at} onClick={()=>go(at-1)} aria-label="المرئية السابقة"><ChevronUp/></button>
        <span>{at===deck.length-1?'نهاية القائمة':'اسحب للأعلى للتالي'}</span>
        {at===deck.length-1?<button onClick={()=>remix()} aria-label="ابدأ من جديد"><Shuffle/></button>:<button onClick={()=>go(at+1)} aria-label="المرئية التالية"><ChevronDown/></button>}
      </div>
    </div>
  </dialog>
}
