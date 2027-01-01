import React,{useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Play,Pause,Heart,Search,SkipForward,SkipBack,Repeat1,BookOpen,Shuffle} from 'lucide-react'
import '@fontsource/amiri/arabic-700.css'
import '@fontsource/noto-sans-arabic/arabic-400.css'
import './style.css'
import soundIndex from './tracks.json'
import videoIndex from './videos.json'
import Flip,{useCatalog} from './Flip'
import {Clapperboard} from 'lucide-react'
const base=import.meta.env.VITE_AUDIO_BASE || 'https://raw.githubusercontent.com/kkkik/__/main/'
const url=t=>base+t.path.split('/').map(encodeURIComponent).join('/')
const fmt=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')
const clean=s=>s.replace(/[أإآ]/g,'ا').replace(/[ً-ٰـ\s]/g,'').replace(/ة/g,'ه').replace(/ى/g,'ي')
const unique=x=>[...new Set(x)].sort((a,b)=>a.localeCompare(b,'ar'))
function App(){
 const tracks=useCatalog(base,'tracks.json',soundIndex)
 const clips=useCatalog(base,'videos.json',videoIndex)
 const [flip,openFlip]=useState(false)
 const readers=unique([...tracks,...clips].map(t=>t.reader))
 const featured=tracks.find(t=>t.reader==='محمود خليل الحصري'&&t.title.includes('الشورى'))

 const audio=useRef(),[song,setSong]=useState(featured),[on,setOn]=useState(false),[time,setTime]=useState(0),[loop,setLoop]=useState(false),[err,error]=useState('')
 const [q,Q]=useState(''),[f,F]=useState({}),[saved,S]=useState(false)
 const [fav,save]=useState(()=>{try{return JSON.parse(localStorage.sakina||'[]')}catch{return []}})
 const list=tracks.filter(t=>(!saved||fav.includes(t.path))&&Object.keys(f).every(k=>!f[k]||t[k]===f[k])&&clean(t.title+t.reader+t.mode).includes(clean(q)))
 function reset(){F({});Q('');S(false)}
 function start(t= song,force=false){
  const a=audio.current
  if(!force&&t.path===song.path&&!a.paused){a.pause();return}
  error('')
  if(t.path!==song.path||!a.src||a.error||force){a.src=url(t);setSong(t);setTime(0)}
  a.play().catch(e=>{if(e.name!=='AbortError')error('تعذّر تحميل التلاوة. تأكد من اتصالك وإتاحة الملفات للعامة ثم أعد المحاولة.')})
 }
 function step(n){if(list.length){let i=list.findIndex(t=>t.path===song.path);start(list[i<0?0:(i+n+list.length)%list.length],true)}}
 function heart(t){let yes=fav.includes(t.path);return <button aria-label="المفضلة" aria-pressed={yes} onClick={()=>{let a=yes?fav.filter(x=>x!==t.path):[...fav,t.path];save(a);try{localStorage.sakina=JSON.stringify(a)}catch{}}}><Heart fill={yes?'currentColor':'none'}/></button>}
 const icon=t=>song.path===t.path&&on?<Pause/>:<Play fill="currentColor"/>
 return <>
 <main><nav><strong><BookOpen/> سَكِينَة</strong><button onClick={()=>{reset();S(!saved)}} aria-pressed={saved}><Heart/> المفضلة ({fav.length})</button></nav>
 <header><small>مكتبة التلاوات القرآنية</small><h1>وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا</h1>
 <p>{tracks.length} صوتية و{clips.length} مرئية من أصوات {readers.length} قارئًا</p>
 <button className="listen" disabled={!list.length} onClick={()=>start(list[Math.floor(Math.random()*list.length)],true)}><Shuffle/> استمع لاختيار عشوائي</button><button className="openFlip" onClick={()=>{audio.current.pause();openFlip(true)}}><Clapperboard/> تقليب المرئيات</button></header>
 {flip && <Flip videos={clips} base={base} close={()=>openFlip(false)}/>}
 <section><h2>{saved?'المفضلة':'التلاوات'} <small>{list.length}</small></h2><button onClick={reset}>عرض الكل</button></section>
 <aside><label><Search/><input placeholder="ابحث بسورة أو قارئ" value={q} onChange={e=>Q(e.target.value)}/></label>
 {Object.entries({reader:'كل القرّاء',mode:'كل المقامات',group:'كل المجموعات'}).map(([k,v])=><select key={k} aria-label={v} value={f[k]||''} onChange={e=>F({...f,[k]:e.target.value})}><option value="">{v}</option>{unique(tracks.map(t=>t[k])).map(x=><option key={x}>{x}</option>)}</select>)}</aside>
 <div className="rows">{!list.length&&<p>لا توجد تلاوات هنا. جرّب عرض الكل أو أضف تلاوة بقلب المفضلة.</p>}
 {list.map(t=><article className={song.path===t.path?'active':''} key={t.path}><button className="track" onClick={()=>start(t)}><i>{icon(t)}</i><b>{t.title}</b><span>{t.reader}</span><em>{t.mode}</em><time>{fmt(t.duration)}</time></button>{heart(t)}</article>)}</div></main>
 <footer><div className="bar"><div><b>{song.title}</b><br/>{song.reader}</div>
 <div className="controls" dir="ltr"><button aria-label="السابق" onClick={()=>step(-1)}><SkipBack/></button><button aria-label="تشغيل أو إيقاف" className="go" onClick={()=>start()}>{icon(song)}</button><button aria-label="التالي" onClick={()=>step(1)}><SkipForward/></button><button aria-pressed={loop} aria-label="تكرار" onClick={()=>setLoop(!loop)}><Repeat1/></button></div>
 <div className="seek" dir="ltr">{fmt(time)}<input aria-label="موضع التشغيل" type="range" min="0" value={time} step=".1" max={audio.current?.duration||song.duration} onChange={e=>{if(audio.current.readyState)audio.current.currentTime=+e.target.value}}/>{fmt(audio.current?.duration||song.duration)}</div>
 {err&&<small role="alert">{err}</small>}</div></footer>
 <audio ref={audio} loop={loop} onPlaying={()=>setOn(true)} onPause={()=>setOn(false)} onEnded={()=>step(1)} onTimeUpdate={e=>setTime(Math.floor(e.target.currentTime))}/></>
}
createRoot(document.getElementById('root')).render(<App/>)
