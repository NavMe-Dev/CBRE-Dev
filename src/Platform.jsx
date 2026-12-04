import {lazy,Suspense,useCallback,useEffect,useMemo,useRef,useState} from 'react'
import {
  ArrowLeft,ArrowUpRight,Building2,Check,ChevronDown,Compass,Globe2,Layers3,
  MapPin,MapPinned,Minus,Pause,Play,Plus,RotateCcw,Search,Sun,X
} from 'lucide-react'
import gsap from 'gsap'
import {distanceKm,directionsLink,mapsLink} from './geospatial/math'
import {mapsKey,reducedMotion} from './geospatial/settings'
import NeighbourhoodMap,{facilitySymbols,GoogleEmbed} from './geospatial/NeighbourhoodMap.jsx'
import {localDate,solarTime,timeLabel} from './solar'
import './platform.css'

const LegacyProperty = lazy(() => import('./App.jsx'))
const PhotorealisticMap = lazy(() => import('./geospatial/PhotorealisticMap.jsx'))
const Experience3D = lazy(() => import('./three/Experience3D.jsx'))
const profile = 'https://www.cbre.com/people/john-christenbury'
const startMinute = 720
const maxMinute = 1320
const minMinute = 360
const timeTicks = [360,540,720,900,1080,1320]

function Intro({enter}) {
  const copy = useRef(null)
  useEffect(() => {
    if (reducedMotion()) return
    const animation = gsap.from(copy.current.children,{y:17,opacity:0,duration:.8,stagger:.09,ease:'power2.out',clearProps:'transform,opacity'})
    return () => animation.kill()
  },[])
  return <main className="executive-intro">
    <img className="executive-city" src="/images/arrival.jpg" alt="Glass façade of Three Resource Square in Charlotte" fetchPriority="high" />
    <header className="executive-header"><div className="executive-brand"><img src="/images/cbre.svg" alt="CBRE" /><span>Property Explorer</span></div><span className="executive-credit">Presented by <strong>MetaDigi Labs</strong></span></header>
    <div className="executive-copy" ref={copy}>
      <span className="platform-eyebrow"><MapPin size={15} /> Charlotte, North Carolina</span>
      <h1>John<br />Christenbury<span>.</span></h1>
      <p className="executive-role">Executive Vice President <span>·</span> CBRE Tenant Representation</p>
      <p className="executive-description">John advises office tenants on real estate and occupancy strategy. Explore two Charlotte properties documented in his CBRE sublease work.</p>
      <div className="executive-actions">
        <button className="platform-primary" onClick={enter}><Globe2 size={19} /> Explore Properties</button>
        <a href={profile} target="_blank" rel="noreferrer">Official CBRE profile <ArrowUpRight size={15}/></a>
      </div>
    </div>
    <div className="intro-caption"><span>Three Resource Square</span><span>Exterior photograph · CoStar</span></div>
  </main>
}

function usePortfolio() {
  const [result,setResult] = useState({data:null,error:false})
  const [attempt,retry] = useState(0)
  useEffect(() => {
    const abort = new AbortController()
    fetch('/data/properties.json',{signal:abort.signal})
      .then(response => {if (!response.ok) throw new Error('Portfolio unavailable');return response.json()})
      .then(data => {
        if (!data.properties?.length || !Array.isArray(data.facilities)) throw new Error('Portfolio is empty')
        setResult({data,error:false})
      })
      .catch(error => {if (error.name !== 'AbortError') setResult({data:null,error:true})})
    return () => abort.abort()
  },[attempt])
  return {...result,retry:() => {setResult({data:null,error:false});retry(value=>value+1)}}
}

function TimeControls({property,minute,setMinute,date,setDate,solar}) {
  const [playing,setPlaying] = useState(false)
  const [speed,setSpeed] = useState(1)
  useEffect(() => {
    if (!playing) return
    const timer = setInterval(() => setMinute(previous => previous + 5*speed > maxMinute ? minMinute : previous + 5*speed),200)
    return () => clearInterval(timer)
  },[playing,speed,setMinute])
  return <section className="time-dock overlay-panel" aria-label="Time simulation">
    <div className="time-readout"><Sun size={19}/><div><span>Local solar time</span><output htmlFor="solar-minute">{timeLabel(minute)}</output></div></div>
    <div className="timeline"><input aria-label="Time of day" id="solar-minute" type="range" min={minMinute} max={maxMinute} step={5} value={minute} onChange={event=>setMinute(Number(event.target.value))} />
      <div aria-hidden="true" className="time-ticks">{timeTicks.map(tick => <span key={tick} style={{left:`${(tick-minMinute)/(maxMinute-minMinute)*100}%`}}>{timeLabel(tick).replace(':00','')}</span>)}</div>
    </div>
    <div className="time-buttons">
      <button aria-label={playing ? 'Pause time' : 'Play time'} onClick={() => setPlaying(!playing)}>{playing ? <Pause size={17}/> : <Play size={17}/>}</button>
      <button aria-label="Reset time" onClick={() => {setPlaying(false);setMinute(startMinute);setSpeed(1)}}><RotateCcw size={17}/></button>
      <select value={speed} aria-label="Playback speed" onChange={event=>setSpeed(Number(event.target.value))}><option value={1}>1×</option><option value={2}>2×</option><option value={4}>4×</option></select>
      <input type="date" aria-label="Simulation date" value={date} min="1900-01-01" max="2100-12-31" onChange={event => {if (event.target.value && event.target.validity.valid) setDate(event.target.value)}} />
    </div>
    <p className="solar-description">{property.timezone.replaceAll('_',' ')} · Sun {Math.round(Math.abs(solar.altitude)*180/Math.PI)}° {solar.altitude<0 ? 'below' : 'above'} horizon</p>
  </section>
}

function Details({property,mode,go}) {
  return <section className="selected-property overlay-panel" aria-label="Selected property">
    <div className="selected-area"><MapPin size={15}/>{property.area}</div>
    <h2>{property.name}</h2>
    <p>{property.address}</p>
    <dl><div><dt>Property type</dt><dd>{property.type}</dd></div>
      <div><dt>Stories</dt><dd>{property.floorCount}</dd></div>
      {property.size && <div><dt>Building area</dt><dd>{property.size}</dd></div>}
      <div><dt>Year built</dt><dd>{property.built}</dd></div></dl>
    <div className="property-actions">
      {mode!=='interior' && property.interiorModel && <button className="platform-primary" onClick={()=>go('interior')}><Layers3 size={17}/> Explore Interior</button>}
      {mode!=='exterior' && property.exterior && <button className="platform-secondary" onClick={()=>go('exterior')}><Building2 size={17}/> Exterior model</button>}
    </div>
    <a className="source-link" href={property.source} target="_blank" rel="noreferrer">{property.association} <ArrowUpRight size={13}/></a>
    {property.floorPlan && <a className="source-link" href={property.floorPlan} target="_blank" rel="noreferrer">{property.floorPlanLabel} <ArrowUpRight size={13}/></a>}
    {property.id==='three-resource-square' && <a className="source-link" href="?view=details">Property photos, amenities and enquiries <ArrowUpRight size={13}/></a>}
  </section>
}

function Nearby({property,radius,setRadius,categories,setCategories,facilities,facility,choose}) {
  return <section className="nearby-panel overlay-panel" aria-label="Neighbourhood controls">
    <label className="radius-label">Neighbourhood radius <output>{radius} km</output><input type="range" aria-label="Neighbourhood radius" min="1" max="15" step="1" value={radius} onChange={event=>setRadius(Number(event.target.value))}/></label>
    <div className="facility-filters" aria-label="Facility categories">{Object.keys(facilitySymbols).map(category =>
      <button key={category} aria-pressed={categories.includes(category)} onClick={() => setCategories(previous => previous.includes(category) ? previous.filter(filter=>filter!==category) : [...previous,category])}>
        <span aria-hidden="true">{facilitySymbols[category]}</span>{category}
      </button>)}</div>
    <ul className="facility-list">{facilities.map(item=><li key={item.id}><button aria-pressed={item.id===facility?.id} onClick={()=>choose(item.id)}>{item.name}<span>{item.distance.toFixed(1)} km</span></button></li>)}
      {facilities.length===0 && <li className="facility-empty">No verified facilities match these filters.</li>}</ul>
    {facility && <div className="facility-detail"><strong>{facility.name}</strong>
      <p>{facility.category} · {facility.distance.toFixed(1)} km straight-line</p><p>{facility.address}</p>
      <a href={directionsLink(property.address,facility.address)} target="_blank" rel="noreferrer">Directions <ArrowUpRight size={13}/></a>
      <a href={facility.source} target="_blank" rel="noreferrer">Source <ArrowUpRight size={13}/></a>
    </div>}
  </section>
}

function Explorer({data,back}) {
  const [mode,setMode] = useState('map')
  const [selected,setSelected] = useState(data.properties[0].id)
  const [mapStatus,setMapStatus] = useState(mapsKey ? 'loading' : 'missing')
  const [mapAttempt,retryMap] = useState(0)
  const [portfolio,setPortfolio] = useState(false)
  const [details,setDetails] = useState(() => !matchMedia('(max-width: 700px)').matches)
  const [search,setSearch] = useState('')
  const [radius,setRadius] = useState(data.properties[0].radius ?? 5)
  const [categories,setCategories] = useState(Object.keys(facilitySymbols))
  const [facilityId,setFacilityId] = useState('')
  const controller = useRef(null)
  const property = data.properties.find(item=>item.id===selected) ?? data.properties[0]
  const [minute,setMinute] = useState(startMinute)
  const [date,setDate] = useState(() => {
    const now = localDate(property.timezone)
    return `${now.year}-${now.month}-${now.day}`
  })
  const solar = useMemo(()=>solarTime(date,minute,property),[date,minute,property])
  const facilities = useMemo(() => data.facilities.map(item=>({...item,distance:distanceKm(property,item)}))
    .filter(item=>item.distance<=radius && categories.includes(item.category)).sort((a,b)=>a.distance-b.distance),[data,property,radius,categories])
  const facility = facilities.find(item=>item.id===facilityId)
  const chooseFacility = useCallback(id => setFacilityId(current=>current===id ? '' : id),[])
  const chooseProperty = useCallback(id => {
    const next = data.properties.find(item=>item.id===id)
    if (!next) return
    setSelected(id)
    setRadius(next.radius ?? 5)
    setFacilityId('')
    setDetails(true)
    setPortfolio(false)
  },[data])

  const matches = data.properties.filter(item=>`${item.name} ${item.address} ${item.area}`.toLowerCase().includes(search.toLowerCase().trim()))
  function go(next) {
    if (next==='map' && mode!=='map' && mapsKey) setMapStatus('loading')
    if (next==='interior') setDetails(false)
    if (next==='neighbourhood') setDetails(false)
    setMode(next)
  }
  const issue = mapStatus==='missing' || mapStatus==='unavailable'
  const local = mode==='exterior' || mode==='interior'

  return <main className="explorer">
    <header className="explorer-header">
      <button className="explorer-brand" onClick={back} aria-label="Return to executive introduction"><img src="/images/cbre.svg" alt="CBRE"/><span>Property Explorer</span></button>
      <div className="explorer-tabs" aria-label="Environment">
        <button aria-pressed={mode==='map'} onClick={()=>go('map')}><Globe2 size={16}/> Globe</button>
        <button aria-pressed={mode==='neighbourhood'} onClick={()=>go('neighbourhood')}><MapPinned size={16}/> Neighbourhood</button>
        {local && <button aria-label="Return to map" onClick={()=>go('map')} className="back-map"><ArrowLeft size={16}/> Return to map</button>}
      </div>
      <div className="explorer-header-actions">
        <button aria-label="Properties" aria-expanded={portfolio} onClick={()=>{setPortfolio(!portfolio);setDetails(false)}}><Search size={17}/><span>Properties</span></button>
        <button aria-label="Details" aria-expanded={details} onClick={()=>{setDetails(!details);setPortfolio(false)}}><Building2 size={17}/><span>Details</span></button>
      </div>
    </header>
    <div className={`explorer-stage ${local ? 'local-mode' : ''}`}>
      <Suspense fallback={<div className="map-status" role="status">Preparing the exploration environment…</div>}>
        {mode==='map' && <>
          {mapsKey && mapStatus!=='unavailable' && <PhotorealisticMap key={mapAttempt} {...{property,solar,controller}} properties={data.properties} onSelect={chooseProperty} onStatus={setMapStatus}/>}
          {mapStatus==='loading' && <div className="map-status" role="status">Connecting to Google Photorealistic 3D Tiles…</div>}
          {issue && <><GoogleEmbed property={property} satellite />
            <div className="map-fallback overlay-panel"><strong>{mapStatus==='missing' ? 'Google 3D requires a Maps Platform key' : 'Google Photorealistic 3D Tiles are unavailable'}</strong>
              <p>Satellite preview. Explore the exterior model and interior while the 3D map is unavailable.</p>
              <button onClick={()=>go('exterior')}>Open exterior model</button><a href={mapsLink(property.address)} target="_blank" rel="noreferrer">Google Maps <ArrowUpRight size={13}/></a>
              {mapStatus==='unavailable' && <button onClick={()=>{setMapStatus('loading');retryMap(n=>n+1)}}>Retry 3D map</button>}
            </div>
          </>}
          {mapStatus==='ready' && <><div className="map-control overlay-panel" aria-label="Map camera controls">
            <button aria-label="Focus selected property" onClick={()=>controller.current?.flyTo(property)}><Compass size={18}/></button>
            <button aria-label="Zoom map in" onClick={()=>controller.current?.zoom(.25)}><Plus size={18}/></button>
            <button aria-label="Zoom map out" onClick={()=>controller.current?.zoom(-.30)}><Minus size={18}/></button>
            <button aria-label="Stop camera flight" onClick={()=>controller.current?.stop()}><X size={18}/></button>
          </div><p className="map-note">Model placement is approximate. Google imagery shows captured lighting.</p></>}
        </>}
        {mode==='neighbourhood' && <NeighbourhoodMap {...{property,radius,facilities,facility}} onFacility={chooseFacility}/>}
        {local && <Experience3D key={`${mode}-${property.id}`} {...{property,solar}} interior={mode==='interior'}/>}
      </Suspense>
      {portfolio && <section className="portfolio-panel overlay-panel" aria-label="Property selection">
        <div className="panel-heading"><h2>Charlotte properties</h2><button aria-label="Close property list" onClick={()=>setPortfolio(false)}><X size={17}/></button></div>
        <label className="portfolio-search"><Search size={16}/><input type="search" placeholder="Search address or property" aria-label="Search properties" value={search} onChange={event=>setSearch(event.target.value)}/></label>
        <ul>{matches.map(item=><li key={item.id}><button aria-pressed={selected===item.id} onClick={()=>chooseProperty(item.id)}><MapPin size={17}/><span><strong>{item.name}</strong><small>{item.area}</small></span>{selected===item.id && <Check size={16}/>}</button></li>)}
          {matches.length===0 && <li className="facility-empty">No matching properties.</li>}</ul>
      </section>}
      {mode==='neighbourhood' && !portfolio && <Nearby {...{property,radius,setRadius,categories,setCategories,facilities,facility}} choose={chooseFacility}/>}
      {details && !portfolio && <div className="details-wrap"><button className="minimize-details" onClick={()=>setDetails(false)} aria-label="Hide property details"><ChevronDown size={17}/></button><Details {...{property,mode,go}}/></div>}
      {local && <span className="model-disclosure">{mode==='interior' ? 'Conceptual interior · illustrative layout and furnishings' : 'Conceptual exterior · approximate geometry'}</span>}
    </div>
    <footer className="explorer-footer"><TimeControls {...{property,minute,setMinute,date,setDate,solar}}/><span className="footer-brand">Powered by <strong>MetaDigi Labs</strong></span></footer>
  </main>
}

export default function Platform() {
  const [entered,setEntered] = useState(false)
  const {data,error,retry} = usePortfolio()
  if (new URLSearchParams(location.search).get('view')==='details') return <><a className="legacy-return" href="/"><ArrowLeft size={17}/> Property Explorer</a><Suspense fallback={<main className="portfolio-loading" role="status">Loading property details…</main>}><LegacyProperty/></Suspense></>
  if (!entered) return <Intro enter={()=>setEntered(true)}/>
  if (error) return <main className="portfolio-loading" role="alert"><h1>Property inventory unavailable</h1><button className="platform-primary" onClick={retry}>Retry loading data</button><button onClick={()=>setEntered(false)}>Back to introduction</button></main>
  if (!data) return <main className="portfolio-loading" role="status">Loading the verified property inventory…</main>
  return <Explorer data={data} back={()=>setEntered(false)}/>
}
