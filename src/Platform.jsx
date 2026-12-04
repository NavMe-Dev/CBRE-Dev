import {lazy,Suspense,useCallback,useEffect,useMemo,useRef,useState} from 'react'
import {
  ArrowLeft,ArrowUpRight,Building2,ChevronDown,Globe2,Layers3,Maximize,Minimize,
  MapPin,MapPinned,Search,X
} from 'lucide-react'
import gsap from 'gsap'
import {distanceKm,directionsLink} from './geospatial/math'
import {googleKey,googleMapId,reducedMotion} from './geospatial/settings'
import {loadCatalog} from './services/propertyService'
import {atmosphereFor} from './three/atmosphere'
import BuildingFloors from './three/BuildingFloors'
import {dayEvents,localDate,solarTime,timelineStart,wrapMinute} from './solar'
import './platform.css'

const facilitySymbols = {Education:'◆',Transit:'▣',Healthcare:'✚',Shopping:'●'}
const LegacyProperty = lazy(() => import('./App.jsx'))
const GoogleNearby = lazy(() => import('./geospatial/GoogleNearby.jsx'))
const EsriMap = lazy(() => import('./geospatial/EsriMap.jsx'))
const loadExperience = () => import('./three/Experience3D.jsx')
const Experience3D = lazy(loadExperience)
const profile = 'https://www.cbre.com/people/john-christenbury'
const maxMinute = 1440
const minMinute = 0

function Intro({enter,entering,leaving,onLeave}) {
  const copy = useRef(null)
  useEffect(() => {
    if (reducedMotion()) return
    const animation = gsap.from(copy.current.children,{y:17,opacity:0,duration:.8,stagger:.09,ease:'power2.out',clearProps:'transform,opacity'})
    return () => animation.kill()
  },[])
  return <main className={`executive-intro ${entering ? 'intro-overlay' : ''} ${leaving ? 'intro-leaving' : ''}`} inert={leaving} onAnimationEnd={event=>{if(event.target===event.currentTarget && leaving) onLeave()}}>
    <img className="executive-city" src="/images/arrival.jpg" alt="Glass façade of Three Resource Square in Charlotte" fetchPriority="high" />
    <img className="executive-portrait" src="/images/executive-portrait-reference.png" alt="Portrait from the supplied landing design" fetchPriority="high" />
    <header className="executive-header"><div className="executive-brand"><img src="/images/cbre.svg" alt="CBRE" /><span>Property Explorer</span></div><span className="executive-credit">Presented by <strong>MetaDigi Labs</strong></span></header>
    <div className="executive-copy" ref={copy}>
      <span className="platform-eyebrow"><MapPin size={15} /> Charlotte, North Carolina</span>
      <h1>John<br />Christenbury<span>.</span></h1>
      <p className="executive-role">Executive Vice President <span>·</span> CBRE Tenant Representation</p>
      <p className="executive-description">John works within CBRE’s Tenant Representation Group, where he focuses on the needs of Tenants. He serves as their strategic advisor, lowering real estate costs and occupancy risks, while maximizing workplace flexibility and productivity. His clients find the knowledge of their industry and powerful network as an added resource to real estate experience.</p>
      <div className="executive-actions">
        <button className="platform-primary" onClick={enter} disabled={entering}><Globe2 size={19} /> Explore Properties</button>
        <a href={profile} target="_blank" rel="noreferrer">Official CBRE profile <ArrowUpRight size={15}/></a>
      </div>
    </div>
  </main>
}

function usePortfolio() {
  const [result,setResult] = useState({data:null,error:false})
  const [attempt,retry] = useState(0)
  useEffect(() => {
    const abort = new AbortController()
    loadCatalog(abort.signal)
      .then(data => setResult({data,error:false}))
      .catch(error => {if (error.name !== 'AbortError') setResult({data:null,error:true})})
    return () => abort.abort()
  },[attempt])
  return {...result,retry:() => {setResult({data:null,error:false});retry(value=>value+1)}}
}

function HorizonIcon({setting}) {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 17h20M4 21h16M6.5 17a5.5 5.5 0 0 1 11 0M4.5 10l1.5 1.5m13.5-1.5L18 11.5"/>
    {setting ? <path d="M12 2v6m-2.5-2.5L12 8l2.5-2.5"/> : <path d="M12 8V2M9.5 4.5 12 2l2.5 2.5"/>}
  </svg>
}

function TimeControls({elapsed,setElapsed,minute,sunrise,sunset}) {
  const time = [Math.floor(minute/60),minute%60].map(value=>String(value).padStart(2,'0')).join(':')
  const event = minute===sunrise ? 'Sunrise' : minute===sunset ? 'Sunset' : ''
  return <section className="time-strip" aria-label="24-hour lighting" style={{'--time-position':`${elapsed/maxMinute*100}%`}}>
    <input aria-label="Time of day" aria-valuetext={event ? `${time}, ${event}` : time} type="range" min={minMinute} max={maxMinute} step={1} value={elapsed} onChange={change=>setElapsed(Number(change.target.value))}/>
    <output className="time-readout" aria-hidden="true">
      {event && <span className="time-event"><HorizonIcon setting={event==='Sunset'}/></span>}
      {time}
    </output>
  </section>
}

function Details({property,mode,go}) {
  return <section className="selected-property overlay-panel" aria-label="Selected property">
    <div className="selected-area"><MapPin size={15}/>{property.area}</div>
    <h2>{property.name}</h2>
    {property.photo && <img className="property-panel-photo" src={property.photo} alt={property.name} loading="lazy"/>}
    <p>{property.address}</p>
    <dl><div><dt>Property type</dt><dd>{property.type}</dd></div>
      <div><dt>Stories</dt><dd>{property.floorCount}</dd></div>
      {property.size && <div><dt>Building area</dt><dd>{property.size}</dd></div>}
      <div><dt>Year built</dt><dd>{property.built}</dd></div></dl>
    <div className="property-actions">
      {mode!=='interior' && property.interiorModel && <button className="platform-primary" onClick={()=>go('interior')}><Layers3 size={17}/> Explore Interior</button>}
      {property.exterior && <button className="platform-secondary" onClick={()=>go(mode==='exterior' ? 'map' : 'exterior')}>
        {mode==='exterior' ? <><MapPin size={17}/> Show on map</> : <><Building2 size={17}/> Explore Building</>}
      </button>}
    </div>
    <a className="source-link" href={property.source} target="_blank" rel="noreferrer">{property.association} <ArrowUpRight size={13}/></a>
    {property.floorPlan && <a className="source-link" href={property.floorPlan} target="_blank" rel="noreferrer">{property.floorPlanLabel} <ArrowUpRight size={13}/></a>}
    {property.id==='three-resource-square' && <a className="source-link" href="?view=details">Property photos, amenities and enquiries <ArrowUpRight size={13}/></a>}
  </section>
}

function Nearby({property,radius,setRadius,categories,setCategories,facilities,facility,choose,facilitySearch,setFacilitySearch,openGoogle}) {
  return <section className="nearby-panel overlay-panel" aria-label="Neighbourhood controls">
    <label className="portfolio-search"><Search size={16}/><input type="search" placeholder="Find a nearby place" aria-label="Filter nearby places" value={facilitySearch} onChange={event=>setFacilitySearch(event.target.value)}/></label>
    {googleKey && googleMapId && <button onClick={openGoogle}>Google Places</button>}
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

function Explorer({data,back,onMapReady}) {
  const [mode,setMode] = useState('map')
  const [sceneReady,setSceneReady] = useState(false)
  const [entryPose,setEntryPose] = useState(null)
  const [startWithFloor,setStartWithFloor] = useState(false)
  const onSceneReady = useCallback(()=>setSceneReady(true),[])
  const [floorByProperty,setFloorByProperty] = useState({})
  const [googleNearby,setGoogleNearby] = useState(false)
  const [facilitySearch,setFacilitySearch] = useState('')
  const [full,setFull] = useState(false)
  useEffect(()=>{
    const onChange=()=>setFull(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange',onChange)
    return ()=>document.removeEventListener('fullscreenchange',onChange)
  },[])
  const [selected,setSelected] = useState(null)
  const [basemap,setBasemap] = useState('street')
  const [neighbourhood,setNeighbourhood] = useState(false)
  const [showNearby,setShowNearby] = useState(false)
  const [mapStatus,setMapStatus] = useState('loading')
  const [imageryStatus,setImageryStatus] = useState('loading')
  const [mapAttempt,retryMap] = useState(0)
  const [details,setDetails] = useState(false)
  const [search,setSearch] = useState('')
  const [radius,setRadius] = useState(data.properties[0].radius ?? 5)
  const [categories,setCategories] = useState(Object.keys(facilitySymbols))
  const [facilityId,setFacilityId] = useState('')
  const controller = useRef(null)
  const previousViews = useRef([])
  const interiorBack = useRef(null)
  const floorsVisible = useRef(false)
  const [floorsReady,setFloorsReady] = useState(false)
  useEffect(()=>{
    if (mapStatus==='unavailable' || (mapStatus==='ready' && imageryStatus!=='loading')) {
      onMapReady()
      return
    }
    const timeout = setTimeout(onMapReady,3000)
    return ()=>clearTimeout(timeout)
  },[mapStatus,imageryStatus,onMapReady])

  const revealFloors = useCallback(()=>{
    if (floorsVisible.current) setFloorsReady(true)
  },[])
  const onOrbitChange = useCallback(locked=>{
    if (locked) revealFloors()
  },[revealFloors])
  const property = data.properties.find(item=>item.id===selected) ?? data.properties[0]
  const level = floorByProperty[property.id] ?? 0
  const onLevel = floor => setFloorByProperty(previous=>({...previous,[property.id]:floor}))
  const [elapsed,setElapsed] = useState(0)
  const [date] = useState(() => {
    const now = localDate(property.timezone)
    return `${now.year}-${now.month}-${now.day}`
  })
  const sunEvents = useMemo(()=>dayEvents(date,property),[date,property])
  const start = timelineStart(sunEvents)
  const minute = wrapMinute(start+elapsed)
  const solar = useMemo(()=>solarTime(date,start+elapsed,property),[date,start,elapsed,property])
  const colourGrade = atmosphereFor(solar)
  const facilities = useMemo(() => data.facilities.map(item=>({...item,distance:distanceKm(property,item)}))
    .filter(item=>item.distance<=radius && categories.includes(item.category) && `${item.name} ${item.address}`.toLowerCase().includes(facilitySearch.trim().toLowerCase())).sort((a,b)=>a.distance-b.distance),[data,property,radius,categories,facilitySearch])
  const facility = facilities.find(item=>item.id===facilityId)
  const chooseFacility = useCallback(id => setFacilityId(current=>current===id ? '' : id),[])
  function rememberView() {
    previousViews.current.push({mode,details,selected,neighbourhood,showNearby,basemap,facilityId,radius,startWithFloor})
  }
  function flyToBuilding(item) {
    floorsVisible.current = true
    setFloorsReady(false)
    controller.current?.flyTo(item,false,revealFloors)
  }
  function goBack() {
    if (googleNearby) {setGoogleNearby(false); return}
    if (mode==='interior' && details) {setDetails(false); return}
    if (mode==='interior' && interiorBack.current?.()) return

    const previous = previousViews.current.pop()
    if (!previous) {back(); return}
    const item = data.properties.find(candidate=>candidate.id===previous.selected) ?? data.properties[0]
    floorsVisible.current = false
    setMode(previous.mode)
    setSelected(previous.selected)
    setDetails(previous.details)
    setNeighbourhood(previous.neighbourhood)
    setShowNearby(previous.showNearby)
    setFacilityId(previous.facilityId)
    setRadius(previous.radius)
    setStartWithFloor(previous.startWithFloor)
    setSceneReady(false)
    changeBasemap(previous.basemap)
    if (previous.mode==='exterior') flyToBuilding(item)
    else if (previous.neighbourhood) controller.current?.nearby(item,previous.radius)
    else if (previous.selected) controller.current?.flyTo(item,true)
    else controller.current?.regional()
  }
  useEffect(()=>{
    function onKeyDown(event) {
      if(event.key==='Escape' && !document.fullscreenElement && !event.defaultPrevented) goBack()
    }
    window.addEventListener('keydown',onKeyDown)
    return ()=>window.removeEventListener('keydown',onKeyDown)
  })
  function chooseProperty(id) {
    const next = data.properties.find(item=>item.id===id)
    if (!next || (selected===id && details && !neighbourhood)) return
    rememberView()
    setSelected(id)
    setRadius(next.radius ?? 5)
    setFacilityId('')
    setDetails(true)
    setNeighbourhood(false)
    setShowNearby(true)
    if (basemap==='street') changeBasemap('satellite')
    if (mode==='exterior') flyToBuilding(next)
    else controller.current?.flyTo(next,true)
    if(next.exterior) loadExperience().then(module=>module.preloadExterior(next.exterior)).catch(()=>{})
  }

  const matches = data.properties.filter(item=>`${item.name} ${item.address} ${item.area}`.toLowerCase().includes(search.toLowerCase().trim()))
  function go(next,floor=false) {
    if(next===mode)return
    if(next==='map') {goBack(); return}
    rememberView()
    if(next==='exterior') {
      if (basemap==='street') changeBasemap('satellite')
      flyToBuilding(property)
    } else {
      floorsVisible.current = false
      setEntryPose(controller.current?.modelView(property) ?? null)
    }
    setStartWithFloor(next==='interior' && floor)
    setSceneReady(false)
    setDetails(next==='exterior')
    setNeighbourhood(false)
    setGoogleNearby(false)
    setMode(next)
  }
  function openNeighbourhood() {
    if (neighbourhood) {goBack(); return}
    rememberView()
    floorsVisible.current = false
    setMode('map')
    setNeighbourhood(true)
    setShowNearby(true)
    controller.current?.nearby(property,radius)
  }
  function changeBasemap(next) {
    if ((next==='photorealistic') !== (basemap==='photorealistic')) setMapStatus('loading')
    setBasemap(next)
  }
  const issue = mapStatus==='unavailable'
  const interior = mode==='interior'
  const mapExterior = mode==='exterior' && !issue
  const local = (mode==='exterior' && issue) || interior


  return <main className="explorer">
    <header className="explorer-header">
      <button className="explorer-brand" onClick={back} aria-label="Return to executive introduction"><img src="/images/cbre.svg" alt="CBRE"/><span>Property Explorer</span></button>
      <div className="explorer-tabs" aria-label="Environment">
        <button onClick={goBack}><ArrowLeft size={16}/> Back</button>
        <button aria-label="Neighbourhood" aria-pressed={neighbourhood} onClick={openNeighbourhood}><MapPinned size={16}/> Neighbourhood</button>
      </div>
      <div className="explorer-header-actions">
        <button aria-label="Close explorer" title="Close explorer" onClick={back}><X size={19}/></button>
        {document.fullscreenEnabled && <button aria-label={full?'Exit full screen':'Full screen'} onClick={()=>{(full?document.exitFullscreen():document.querySelector('.explorer').requestFullscreen()).catch(()=>{})}}>{full?<Minimize size={17}/>:<Maximize size={17}/>}</button>}
        {interior && <button aria-label="Details" aria-expanded={details} onClick={()=>setDetails(!details)}><Building2 size={17}/><span>Details</span></button>}
      </div>
    </header>
    <div className={`explorer-workspace ${interior ? 'is-local' : ''}`}>
    <div className={`explorer-stage ${local ? 'local-mode' : ''} ${interior && sceneReady ? 'interior-active' : mapExterior ? 'map-exterior' : local && mode==='exterior' ? 'exterior-active' : ''}`}>
      <Suspense fallback={<div className="map-status" role="status">Preparing the exploration environment…</div>}>
        {!issue && <div className="explorer-map-frame">
          <EsriMap key={mapAttempt} {...{property,solar,controller,radius,facilities,facility,selected,basemap,showNearby}} level={mapExterior ? level : 0}
            properties={data.properties} onSelect={chooseProperty} onFacility={id=>{if (!neighbourhood) {rememberView();setNeighbourhood(true)} chooseFacility(id)}}
            onStatus={setMapStatus} onImageryStatus={setImageryStatus} onOrbitChange={onOrbitChange}/>
          {basemap==='satellite' && <div className="satellite-grade" aria-hidden="true" style={{
            '--cool-grade':(1-Math.max(colourGrade.dusk,colourGrade.dawn))*(.16+.32*colourGrade.twilight+.12*(1-colourGrade.daylight)),
            '--warm-grade':Math.max(colourGrade.dawn*.68,colourGrade.dusk*.9)
          }}/>}
          {interior && <button className="site-map-return" aria-label="Back from floor" onClick={goBack}><ArrowLeft size={15}/> Back</button>}
        </div>}
        {!local && <>
          {mapStatus==='loading' && <div className="map-status" role="status">Loading the Esri property map…</div>}
          {issue && <div className="map-fallback overlay-panel" role="alert"><strong>The interactive map could not start</strong>
            <p>The local exterior model is still available.</p>
            <button onClick={()=>go('exterior')}>Open exterior model</button>
            <button onClick={()=>{setMapStatus('loading');setImageryStatus('loading');retryMap(n=>n+1)}}>Retry map</button>
          </div>}
          {!issue && <p className="map-note" role="status">{imageryStatus==='google' ? 'Google Photorealistic 3D Tiles · Model placement is approximate' : imageryStatus==='unavailable' ? 'Esri imagery could not load.' : imageryStatus==='loading' ? 'Loading Esri imagery…' : basemap==='street' ? 'Esri topographic map' : 'Esri World Imagery · Model placement is approximate'}</p>}
        </>}
        {local && <>
          {!sceneReady && <div className="transition-status" role="status">Opening {interior ? 'the floor' : 'the building'}…</div>}
          <Suspense fallback={null}>
            <div className={`experience-reveal ${sceneReady ? 'is-ready' : ''}`} inert={!sceneReady}>
              <Experience3D key={`${mode}-${property.id}`} {...{property,solar,interior,level,onLevel,entryPose,startWithFloor,interiorBack}} onReady={onSceneReady} onEnter={()=>go('interior',true)}/>
            </div>
          </Suspense>
        </>}
      </Suspense>
      {mapExterior && floorsReady && <BuildingFloors {...{property,level,onLevel}} onEnter={()=>go('interior',true)}/>}
      <TimeControls {...{elapsed,setElapsed,minute}} {...sunEvents}/>
      {!local && !issue && <div className="map-layer-switch" aria-label="Map layers">
        {[['street','Map'],['satellite','Satellite'],...(googleKey?[['photorealistic','Photorealistic']]:[])].map(([key,label])=>
          <button key={key} aria-pressed={basemap===key} onClick={()=>changeBasemap(key)}>{label}</button>)}
      </div>}
      {googleNearby && <Suspense fallback={<div className="map-status" role="status">Loading Google Places…</div>}><GoogleNearby key={property.id} {...{property,radius}} close={()=>setGoogleNearby(false)}/></Suspense>}
      {interior && details && <div className="details-wrap"><button className="minimize-details" onClick={()=>setDetails(false)} aria-label="Hide property details"><ChevronDown size={17}/></button><Details {...{property,mode,go}}/></div>}
      {local && <span className="model-disclosure">{mode==='interior' ? (property.id==='three-resource-square' ? 'Reconstructed from supplied plan · illustrative finishes and furnishings' : 'Conceptual interior · illustrative layout and furnishings') : 'Conceptual exterior · approximate geometry'}</span>}
    </div>
    {!interior && <aside className="portfolio-sidebar" aria-label="Property portfolio">
      <div className="portfolio-sidebar-heading">
        {(neighbourhood || details) && <button onClick={goBack}><ArrowLeft size={16}/> Back</button>}
        <h2>{neighbourhood ? 'Neighbourhood' : details ? 'Property details' : 'John Christenbury'}</h2>
        {!details && !neighbourhood && <span>{matches.length} {matches.length===1 ? 'property' : 'properties'}</span>}
      </div>
      {neighbourhood ? <Nearby {...{property,radius,setRadius,categories,setCategories,facilities,facility,facilitySearch,setFacilitySearch}} choose={chooseFacility} openGoogle={()=>setGoogleNearby(true)}/> :
        details ? <Details {...{property,mode,go}}/> : <>
          <label className="portfolio-search"><Search size={16}/><input type="search" placeholder="Search by property or address" aria-label="Search properties" value={search} onChange={event=>setSearch(event.target.value)}/></label>
          <ul className="portfolio-cards">{matches.map(item=><li key={item.id}><button onClick={()=>chooseProperty(item.id)}>
            {item.photo && <img src={item.photo} alt="" loading="lazy"/>}
            <span><small>{item.type}</small><strong>{item.name}</strong><span>{item.address}</span><small>{item.floorCount} floors{item.size && ` · ${item.size}`}</small></span>
          </button></li>)}</ul>
          {!matches.length && <p className="facility-empty">No matching properties.</p>}
        </>}
    </aside>}
    </div>
  </main>
}

export default function Platform() {
  const [entered,setEntered] = useState(() => new URLSearchParams(location.search).get('view')==='map')
  const [introVisible,setIntroVisible] = useState(!entered)
  const [mapReady,setMapReady] = useState(false)
  const {data,error,retry} = usePortfolio()
  const onMapReady = useCallback(()=>setMapReady(true),[])
  function close() {
    setEntered(false)
    setMapReady(false)
    setIntroVisible(true)
    if (new URLSearchParams(location.search).get('view')==='map') history.replaceState(null,'',location.pathname)
  }
  if (new URLSearchParams(location.search).get('view')==='details') return <><a className="legacy-return" href="/"><ArrowLeft size={17}/> Back</a><Suspense fallback={<main className="portfolio-loading" role="status">Loading property details…</main>}><LegacyProperty/></Suspense></>
  return <>
    {entered && (error ? <main className="portfolio-loading" role="alert"><h1>Property inventory unavailable</h1><button className="platform-primary" onClick={retry}>Retry loading data</button><button onClick={close}>Back to introduction</button></main> :
      data ? <div inert={introVisible}><Explorer data={data} back={close} onMapReady={onMapReady}/></div> :
      <main className="portfolio-loading" role="status">Loading the verified property inventory…</main>)}
    {introVisible && <Intro enter={()=>setEntered(true)} entering={entered} leaving={entered && (mapReady || error)} onLeave={()=>setIntroVisible(false)}/>}
  </>
}
