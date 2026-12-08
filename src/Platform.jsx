import {lazy,Suspense,useCallback,useEffect,useId,useMemo,useRef,useState} from 'react'
import {
  ArrowLeft,ArrowUpRight,Building2,ChevronRight,ChevronUp,Compass,Globe2,RotateCcw,
  LocateFixed,MapPin,MapPinned,Minus,Plus,Search,X
} from 'lucide-react'
import {distanceKm,directionsLink} from './geospatial/math'
import {neighbourhoodPlaces} from './geospatial/neighbourhoodPlaces'
import {googleKey,googleMapId,reducedMotion} from './geospatial/settings'
import {loadCatalog} from './services/propertyService'
import SiteNavigation from './SiteNavigation'
import BuildingFloors from './three/BuildingFloors'
import {SatelliteGrade,TimeControls,useSolarTimeline} from './TimeControls'
import './platform.css'

const neighbourhoodRadii = [1,3,5,10,20]
const defaultNeighbourhoodRadius = 10
const LegacyProperty = lazy(() => import('./App.jsx'))
const GoogleNearby = lazy(() => import('./geospatial/GoogleNearby.jsx'))
const LocalBuilding = lazy(() => import('./three/Experience3D.jsx'))
const markSceneReady = () => {}
const EsriMap = lazy(() => import('./geospatial/EsriMap.jsx'))
function Intro({enter,entering,leaving,onLeave,properties,listings,listingSnapshot}) {
  useEffect(()=>{if (leaving && reducedMotion()) onLeave()},[leaving,onLeave])
  return <main className={`executive-intro ${entering ? 'intro-overlay' : ''} ${leaving ? 'intro-leaving' : ''}`} inert={leaving} onAnimationEnd={event=>{if(event.target===event.currentTarget && leaving) onLeave()}}>
    <img srcSet="/images/arrival-small.jpg 960w, /images/arrival.jpg 1920w" sizes="100vw" className="executive-city" src="/images/arrival.jpg" alt="Glass façade of Three Resource Square in Charlotte" fetchPriority="high" />
    <img className="executive-portrait" src="/images/executive-portrait-reference.png" alt="Portrait from the supplied landing design" fetchPriority="high" />
    <SiteNavigation credit {...{properties,listings,listingSnapshot}} onExplore={enter}/>
    <div className="executive-demo-badge" aria-label="Demonstration site attribution">
      <span className="executive-demo-status"><i aria-hidden="true"/> Demo site</span>
      <p>Demo by NavMe, Product by MetaDigi Labs Inc.</p>
    </div>
    <div className="executive-copy">
      <span className="platform-eyebrow"><MapPin size={15} /> Charlotte, North Carolina</span>
      <h1>John<br />Christenbury<span>.</span></h1>
      <p className="executive-role">Executive Vice President</p>
      <p className="executive-description">John works within CBRE’s Tenant Representation Group, where he focuses on the needs of Tenants. He serves as their strategic advisor, lowering real estate costs and occupancy risks, while maximizing workplace flexibility and productivity. His clients find the knowledge of their industry and powerful network as an added resource to real estate experience.</p>
      <div className="executive-actions">
        <button className="platform-primary" onClick={()=>enter()} disabled={entering}><Globe2 size={19} /> Explore Properties</button>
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

function Details({property,expanded,inside,level,onLevel,onEnter,onExterior,onInspect}) {
  return <section className="selected-property overlay-panel" aria-label="Selected property">
    <div className="selected-area"><MapPin size={15}/>{property.area}</div>
    <h2>{property.name}</h2>
    {expanded && (inside ? <button className="platform-secondary building-exterior-button" onClick={onExterior}><Building2 size={17}/> Back to Exterior</button> :
      property.interiorModel && <BuildingFloors inline {...{property,level,onLevel,onEnter}}/>)}
    {property.photo && <img className="property-panel-photo" src={property.photo} alt={property.name} loading="lazy"/>}
    <p>{property.address}</p>
    <dl><div><dt>Property type</dt><dd>{property.type}</dd></div>
      {property.floorCount && <div><dt>Stories</dt><dd>{property.floorCount}</dd></div>}
      {property.size && <div><dt>Building area</dt><dd>{property.size}</dd></div>}
      {property.built && <div><dt>Year built</dt><dd>{property.built}</dd></div>}</dl>
    {!inside && property.amenityTargets?.canopy && <div className="property-actions">
      <button className="platform-secondary" onClick={()=>onInspect('canopy')}>View Keswick canopy</button>
    </div>}
    {property.id!=='fort-mill-on-campus' && property.interiorLabel && property.floorPlan && <p><a href={property.floorPlan} target="_blank" rel="noreferrer">{property.floorPlanLabel}</a></p>}
    {property.mapOnly && <p><a href={directionsLink(undefined,property.address)} target="_blank" rel="noreferrer">Get directions <ArrowUpRight size={14}/></a></p>}
    {!property.interiorModel && <div className="interior-availability"><span>Interior tours</span><strong>Coming soon</strong></div>}
  </section>
}

function Nearby({property,radius,changeRadius,setRadius,category,setCategory,facilities,facility,choose,hoveredFacility,setHoveredFacility,clearFacility,facilitySearch,setFacilitySearch,openGoogle,close,collapsed,toggle,categories}) {
  const bodyId = useId()
  return <aside data-collapsed={collapsed} className="neighbourhood-panel" aria-labelledby="neighbourhood-title">
    <header className="neighbourhood-heading">
      <h2 id="neighbourhood-title">Neighbourhood</h2>
      <button className="mobile-sheet-toggle" aria-label={collapsed ? 'Expand nearby destinations' : 'Collapse nearby destinations'} aria-expanded={!collapsed} aria-controls={bodyId} onClick={toggle}><ChevronUp size={19}/></button>
      <button className="neighbourhood-close" onClick={close} aria-label="Close Neighbourhood"><X size={17}/></button>
    </header>
    <div className="sheet-body" id={bodyId}>
    <p className="neighbourhood-property">{property.name}</p>
    <button className="neighbourhood-return" onClick={close}><ArrowLeft size={15}/> Return to Property</button>
    <p className="neighbourhood-count" role="status">{facilities.length} {facilities.length===1 ? 'place' : 'places'} within {radius} km · straight-line distance</p>
    <div className="neighbourhood-filters">
      <label className="neighbourhood-search"><Search size={16}/><input type="search" placeholder="Name, category or address" aria-label="Filter nearby places" value={facilitySearch} onChange={event=>setFacilitySearch(event.target.value)}/></label>
      <fieldset className="neighbourhood-radius">
        <legend>Discovery radius</legend>
        <div>{neighbourhoodRadii.map(distance=><button key={distance} aria-pressed={radius===distance} onClick={()=>changeRadius(distance)}>{distance} km</button>)}</div>
      </fieldset>
      <div className="mobile-category-buttons" role="group" aria-label="Explore by category">
        {['',...categories].map(value=><button key={value} aria-pressed={category===value} onClick={()=>setCategory(value)}>{value || 'All'}</button>)}
      </div>
      <label className="neighbourhood-category">Explore by category
        <select value={category} onChange={event=>setCategory(event.target.value)}>
          <option value="">All categories</option>
          {categories.map(item=><option key={item}>{item}</option>)}
        </select>
      </label>
      <button className="neighbourhood-clear" onClick={()=>{setCategory('');setFacilitySearch('');setRadius(defaultNeighbourhoodRadius);clearFacility()}}>Clear filters</button>
      {googleKey && googleMapId && <button className="neighbourhood-clear" onClick={openGoogle}>Google Places</button>}
    </div>
    <h3>Nearby destinations</h3>
    <ul className="facility-list">{facilities.map(item=><li key={item.id}><button
      aria-pressed={item.id===facility?.id} data-highlighted={item.id===hoveredFacility}
      onPointerEnter={()=>setHoveredFacility(item.id)} onPointerLeave={()=>setHoveredFacility('')}
      onFocus={()=>setHoveredFacility(item.id)} onBlur={()=>setHoveredFacility('')}
      onClick={()=>choose(item.id)}>
      <MapPin size={16} aria-hidden="true"/>
      <span className="facility-list-name"><strong>{item.name}</strong><small>{item.category}</small></span>
      <span>{item.distance.toFixed(1)} km</span><ChevronRight size={14} aria-hidden="true"/>
    </button></li>)}
      {facilities.length===0 && <li className="facility-empty">No verified facilities match these filters.</li>}</ul>
    </div>
  </aside>
}

function Explorer({data,back,onMapReady,initialPropertyId}) {
  const [mode,setMode] = useState('map')
  const [level,setLevel] = useState(0)
  const [inside,setInside] = useState(false)
  const [interiorView,setInteriorView] = useState('walk')
  const [sheetCollapsed,setSheetCollapsed] = useState(true)
  const [nearbyCollapsed,setNearbyCollapsed] = useState(false)
  const sheetId = useId()
  const [googleNearby,setGoogleNearby] = useState(false)
  const [facilitySearch,setFacilitySearch] = useState('')
  const [selected,setSelected] = useState(null)
  const [basemap,setBasemap] = useState('street')
  const [exteriorScene,setExteriorScene] = useState(false)
  const [neighbourhood,setNeighbourhood] = useState(false)
  const [mapStatus,setMapStatus] = useState('loading')
  const [imageryStatus,setImageryStatus] = useState('loading')
  const [mapAttempt,retryMap] = useState(0)
  const [details,setDetails] = useState(false)
  const [search,setSearch] = useState('')
  const [portfolioFilter,setPortfolioFilter] = useState('all')
  const [propertyTypeFilter,setPropertyTypeFilter] = useState('all')
  const [transactionFilter,setTransactionFilter] = useState('all')
  const [radius,setRadius] = useState(defaultNeighbourhoodRadius)
  const [category,setCategory] = useState('')
  const [facilityId,setFacilityId] = useState('')
  const [hoveredFacility,setHoveredFacility] = useState('')
  const controller = useRef(null)
  const previousViews = useRef([])
  const initialProperty = useRef(initialPropertyId)
  const interiorBack = useRef(null)
  const content = useRef(null)
  const sidebar = useRef(null)
  const propertyDetails = useRef(null)
  useEffect(()=>{
    if (mapStatus==='unavailable' || (mapStatus==='ready' && imageryStatus!=='loading')) {
      onMapReady()
      return
    }
    const timeout = setTimeout(onMapReady,3000)
    return ()=>clearTimeout(timeout)
  },[mapStatus,imageryStatus,onMapReady])

  const property = data.properties.find(item=>item.id===selected) ?? data.properties[0]
  const {solar,...timeControls} = useSolarTimeline(property)
  const destinations = useMemo(() => {
    const byId = new Map((neighbourhoodPlaces[property.id] ?? []).map(place=>[place.id,place]))
    for (const place of data.facilities) byId.set(place.id,place)
    return [...byId.values()].map(place=>({...place,distance:distanceKm(property,place)}))
  },[data,property])
  const radiusDestinations = useMemo(()=>destinations.filter(place=>place.distance<=radius),[destinations,radius])
  const facilities = useMemo(() => {
    const query=facilitySearch.trim().toLowerCase()
    return radiusDestinations.filter(place=>(!category || place.category===category) &&
      `${place.name} ${place.category} ${place.address}`.toLowerCase().includes(query))
      .sort((a,b)=>a.distance-b.distance)
  },[radiusDestinations,category,facilitySearch])
  const categories = useMemo(()=>[...new Set(destinations.map(place=>place.category))],[destinations])
  const facility = facilities.find(item=>item.id===facilityId)
  function chooseFacility(id) {
    const destination = facilities.find(item=>item.id===id)
    if (!destination) return
    setFacilityId(id)
    controller.current?.nearby(destination,.65)
  }
  function recenterNeighbourhood() {
    setFacilityId('')
    setHoveredFacility('')
    controller.current?.neighbourhoodView(property,radius)
  }
  function changeRadius(distance) {
    if (distance===20) changeBasemap('satellite')
    if (distance===radius) recenterNeighbourhood()
    else {
      setFacilityId('')
      setHoveredFacility('')
      setRadius(distance)
    }
  }
  function rememberView() {
    previousViews.current.push({mode,details,selected,neighbourhood,basemap,facilityId,radius,category,facilitySearch,level,inside,sheetCollapsed,nearbyCollapsed,interiorView,exteriorScene})
  }
  function goBack() {
    if (googleNearby) {setGoogleNearby(false); return}
    if (!neighbourhood && inside) {
      if (!interiorBack.current?.()) setInside(false)
      return
    }

    const previous = previousViews.current.pop()
    if (!previous) {back(); return}
    const item = data.properties.find(candidate=>candidate.id===previous.selected) ?? data.properties[0]
    if (mode==='property-page' && previous.mode==='map') content.current?.scrollTo({top:0,behavior:'instant'})
    setMode(previous.mode)
    setLevel(previous.level)
    setInside(previous.inside)
    setInteriorView(previous.interiorView)
    setSheetCollapsed(previous.sheetCollapsed)
    setNearbyCollapsed(previous.nearbyCollapsed)
    setSelected(previous.selected)
    setDetails(previous.details)
    setNeighbourhood(previous.neighbourhood)
    setHoveredFacility('')
    setFacilityId(previous.facilityId)
    setRadius(previous.radius)
    setCategory(previous.category)
    setFacilitySearch(previous.facilitySearch)
    changeBasemap(previous.basemap)
    setExteriorScene(previous.exteriorScene)
    if (!previous.neighbourhood) {
      if (previous.selected) controller.current?.flyTo(item,true)
      else controller.current?.regional()
    }
  }
  useEffect(()=>{
    function onKeyDown(event) {
      if(event.key==='Escape' && !document.fullscreenElement && !document.querySelector('dialog[open]') && !event.defaultPrevented) goBack()
    }
    window.addEventListener('keydown',onKeyDown)
    return ()=>window.removeEventListener('keydown',onKeyDown)
  })
  function chooseProperty(id,force=false) {
    const next = data.properties.find(item=>item.id===id)
    if (!next) return
    setSheetCollapsed(false)
    const opensExterior = Boolean(next.overlay || next.exterior)
    if (!force && selected===id && details && !neighbourhood && (!opensExterior || (propertyPage && basemap==='satellite' && !exteriorScene && !inside))) return
    rememberView()
    setSelected(id)
    setMode(opensExterior ? 'property-page' : 'map')
    setLevel(0)
    setInside(false)
    setFacilityId('')
    setDetails(true)
    setNeighbourhood(false)
    setHoveredFacility('')
    changeBasemap(opensExterior ? 'satellite' : 'street')
    controller.current?.flyTo(next,false,undefined,{pitch:-20,orbit:true})
  }

  useEffect(()=>{
    if (!initialProperty.current || mapStatus==='loading') return
    const id = initialProperty.current
    initialProperty.current = null
    chooseProperty(id)
  },[mapStatus])

  const hotPropertyNames = new Set(['The Live Oak Building','8845 Red Oak Boulevard','Three Resource Square'])
  const portfolioOrder = ['three-resource-square','fort-mill-on-campus','camp-north-end']
  const portfolioRank = item => {
    const rank = portfolioOrder.indexOf(item.propertyId ?? item.id)
    return rank < 0 ? portfolioOrder.length : rank
  }
  const matches = (data.listings ?? data.properties).filter(item=>{
    const matchesSearch=`${item.name} ${item.address} ${item.area ?? ''}`.toLowerCase().includes(search.toLowerCase().trim())
    const matchesHot=portfolioFilter==='all' || portfolioFilter==='hot' && hotPropertyNames.has(item.name)
    const matchesType=propertyTypeFilter==='all' || item.propertyType===propertyTypeFilter
    const matchesTransaction=transactionFilter==='all' || transactionFilter==='lease' && item.dealType==='lease' || transactionFilter==='sale-lease' && item.dealType==='sale-lease'
    return matchesSearch && matchesHot && matchesType && matchesTransaction
  }).sort((first,second)=>portfolioRank(first)-portfolioRank(second))
  function openNeighbourhood() {
    if (!selected || !details) return
    if (neighbourhood) {goBack(); return}
    rememberView()
    setNeighbourhood(true)
    changeBasemap('satellite')
    setNearbyCollapsed(false)
    setRadius(defaultNeighbourhoodRadius)
    setCategory('')
    setFacilitySearch('')
    setFacilityId('')
    content.current?.scrollTo({top:0,behavior:'instant'})
  }
  function changeBasemap(next) {
    setExteriorScene(false)
    if ((next==='photorealistic') !== (basemap==='photorealistic')) setMapStatus('loading')
    setBasemap(next)
  }
  const issue = mapStatus==='unavailable'
  const propertyPage = mode==='property-page'
  const showInterior = propertyPage && inside && !neighbourhood
  const showExteriorScene = exteriorScene && propertyPage && !neighbourhood && property.id==='three-resource-square'
  const showLocalBuilding = propertyPage && !neighbourhood && (showInterior || showExteriorScene || issue)
  function exploreBuilding() {
    if (!propertyPage) {
      rememberView()
      setMode('property-page')
    }
    setSheetCollapsed(true)
    if (property.id==='three-resource-square' && property.exterior) {
      setExteriorScene(true)
    } else {
      controller.current?.flyTo(property,false,undefined,{range:140,pitch:-18})
    }
    sidebar.current?.scrollTo({top:0,behavior:'instant'})
  }
  function enterInterior(view='walk',selectedFloor) {
    setInteriorView(view)
    setLevel(floor=>selectedFloor ?? (floor || 1))
    setInside(true)
  }

  const enterSelectedFloor = floor=>enterInterior('walk',floor)

  function openTour(view) {
    exploreBuilding()
    enterInterior(view)
  }

  function viewPropertyDetails() {
    exploreBuilding()
    requestAnimationFrame(()=>{
      propertyDetails.current?.focus({preventScroll:true})
      propertyDetails.current?.scrollIntoView({block:'start'})
    })
  }

  function closeProperty() {
    setExteriorScene(false)
    setDetails(false)
    setSheetCollapsed(true)
    setMode('map')
    setLevel(0)
    setInside(false)
    content.current?.scrollTo({top:0,behavior:'instant'})
  }
  function inspectBuilding(feature) {
    setExteriorScene(false)
    const target=property.amenityTargets?.[feature]
    const fallback={
      entry:{point:[5.7,2.3,14.9],label:'Ground-floor lobby',radii:[5,3.5,5]},
      parking:{point:[0,0,25],label:'Surface parking',radii:[42,2.5,8]}
    }[feature]
    const amenity=target ?? fallback
    if (neighbourhood) goBack()
    setInside(false)
    setLevel(0)
    controller.current?.flyTo(property,false,undefined,{
      point:amenity?.point,
      feature:amenity ? feature : undefined,
      featureLabel:amenity?.label,
      focusRadii:amenity?.radii
    })
    content.current?.scrollTo({top:0})
  }

  function browseProperties(propertyId) {
    if (propertyId) {
      chooseProperty(propertyId,true)
      content.current?.scrollTo({top:0,behavior:'instant'})
      return
    }
    if (selected || neighbourhood || propertyPage) rememberView()
    setMode('map')
    setSelected(null)
    setDetails(false)
    setSheetCollapsed(false)
    setNeighbourhood(false)
    setGoogleNearby(false)
    setLevel(0)
    setInside(false)
    setFacilityId('')
    setHoveredFacility('')
    changeBasemap('street')
    controller.current?.regional()
    content.current?.scrollTo({top:0,behavior:'instant'})
  }

  const mapWorkspace = <div className={`explorer-workspace ${neighbourhood ? 'is-neighbourhood' : ''} ${facility || googleNearby ? 'has-destination' : ''}`}>
    <div className={`explorer-stage ${showInterior ? 'explorer-building-interior' : showExteriorScene ? 'explorer-exterior-scene' : ''}`}>
      <Suspense fallback={<div className="map-status" role="status">Preparing the exploration environment…</div>}>
        {!issue && <div className="explorer-map-frame" hidden={showInterior || showExteriorScene}>
          <EsriMap key={mapAttempt} {...{property,solar,controller,radius,facilities,facility,hoveredFacility,selected,basemap}} frameDestinations={radiusDestinations} showNearby={neighbourhood} paused={showInterior || showExteriorScene || googleNearby} level={propertyPage && !neighbourhood ? level : 0}
            properties={data.properties} onSelect={neighbourhood ? recenterNeighbourhood : chooseProperty} onFloorClick={enterSelectedFloor} onFacility={chooseFacility} onFacilityHover={setHoveredFacility}
            onStatus={setMapStatus} onImageryStatus={setImageryStatus}/>
          {basemap==='satellite' && <SatelliteGrade solar={solar}/>}
        </div>}
        {!showLocalBuilding && mapStatus==='loading' && <div className="map-status" role="status">Loading the Esri property map…</div>}
        {issue && !showLocalBuilding && <div className="map-fallback overlay-panel" role="alert"><strong>The interactive map could not start</strong>
          <p>The local exterior model is still available.</p>
          {property.exterior && <button onClick={exploreBuilding}>Open exterior model</button>}
          <button onClick={()=>{setMapStatus('loading');setImageryStatus('loading');retryMap(n=>n+1)}}>Retry map</button>
        </div>}
        {!issue && !showInterior && !showExteriorScene && imageryStatus==='unavailable' && <p className="map-note" role="status">Map imagery is unavailable.</p>}
      </Suspense>
      {showLocalBuilding && <Suspense fallback={<div className="map-status" role="status">Loading the 3D model…</div>}>
        <LocalBuilding key={`${property.id}:${showInterior}`} {...{property,solar,level,interiorBack}} interior={showInterior} initialView={interiorView}
          onLevel={setLevel} onFloorClick={property.interiorModel ? enterSelectedFloor : undefined} onEnter={()=>enterInterior()} onReady={markSceneReady}/>
      </Suspense>}
      {showInterior && <button className="mobile-back-map platform-secondary" onClick={()=>{setInside(false);content.current?.scrollTo({top:0,behavior:'instant'})}}><ArrowLeft size={17}/> Back to Exterior</button>}
      <TimeControls {...timeControls}/>
      {(!issue || showExteriorScene) && !showInterior && <div className="map-layer-switch" role="group" aria-label="Map layers">
        {[['street','Map'],['satellite','Satellite'],...(googleKey?[['photorealistic','Photorealistic']]:[])].map(([key,label])=>
          <button key={key} aria-pressed={!showExteriorScene && basemap===key} onClick={()=>changeBasemap(key)}>{label}</button>)}
      </div>}
      {propertyPage && !neighbourhood && !showInterior && !showExteriorScene && !issue && <div className="neighbourhood-map-tools" role="group" aria-label="Building camera controls">
        <button aria-label="Zoom in" title="Zoom in" onClick={()=>controller.current?.zoom(.25)}><Plus size={19}/></button>
        <button aria-label="Zoom out" title="Zoom out" onClick={()=>controller.current?.zoom(-1/3)}><Minus size={19}/></button>
        <button aria-label="Rear view" title="Rear view" onClick={()=>controller.current?.flyTo(property,false,undefined,{heading:180})}><Compass size={19}/></button>
        <button aria-label="Reset camera" title="Reset camera" onClick={()=>controller.current?.flyTo(property)}><RotateCcw size={19}/></button>
      </div>}
      {neighbourhood && !issue && !googleNearby && <div className="neighbourhood-map-tools" role="group" aria-label="Neighbourhood map controls">
        <button aria-label="Recenter neighbourhood" title="Recenter neighbourhood" onClick={recenterNeighbourhood}><LocateFixed size={19}/></button>
        <button aria-label="Zoom in" title="Zoom in" onClick={()=>controller.current?.zoom(.25)}><Plus size={19}/></button>
        <button aria-label="Zoom out" title="Zoom out" onClick={()=>controller.current?.zoom(-1/3)}><Minus size={19}/></button>
      </div>}
      {neighbourhood && facility && !googleNearby && <section className="destination-card" aria-label="Selected destination">
        <div className="destination-card-heading">
          <p>{facility.category} · {facility.distance.toFixed(1)} km away</p>
          <button aria-label="Close destination details" onClick={()=>setFacilityId('')}><X size={16}/></button>
        </div>
        <h3>{facility.name}</h3>
        <p className="destination-address">{facility.address}</p>
        <div className="destination-links">
          <a href={directionsLink(property.address,facility.address)} target="_blank" rel="noreferrer">Directions <ArrowUpRight size={14}/></a>
          <a href={facility.source} target="_blank" rel="noreferrer">Source <ArrowUpRight size={14}/></a>
        </div>
      </section>}
      {googleNearby && <Suspense fallback={<div className="map-status" role="status">Loading Google Places…</div>}><GoogleNearby key={property.id} {...{property,radius}} close={()=>setGoogleNearby(false)}/></Suspense>}

    </div>
    {neighbourhood && <Nearby {...{property,radius,changeRadius,setRadius,category,setCategory,facilities,facility,hoveredFacility,setHoveredFacility,facilitySearch,setFacilitySearch,categories}} collapsed={nearbyCollapsed} toggle={()=>setNearbyCollapsed(value=>!value)} choose={chooseFacility} clearFacility={()=>setFacilityId('')} close={goBack} openGoogle={()=>setGoogleNearby(true)}/>}
    {!neighbourhood && <aside className="portfolio-sidebar" data-collapsed={sheetCollapsed} ref={sidebar} aria-label="Property portfolio">
      <div className="portfolio-sidebar-heading">
        <h2>{details ? <><span className="desktop-sheet-title">Property details</span><span className="mobile-sheet-title">{property.name}</span></> : 'John Christenbury'}</h2>
        <button className="mobile-sheet-toggle" aria-label={sheetCollapsed ? 'Expand property sheet' : 'Collapse property sheet'} aria-expanded={!sheetCollapsed} aria-controls={sheetId} onClick={()=>setSheetCollapsed(value=>!value)}><ChevronUp size={19}/></button>
        {details && <button className="mobile-sheet-close" aria-label="Close property details" onClick={closeProperty}><X size={19}/></button>}
        {selected && details && <button className="portfolio-neighbourhood" onClick={openNeighbourhood}><MapPinned size={16}/> Neighbourhood</button>}
      </div>
      <div className="sheet-body" id={sheetId}>
      {details ? <>
        {!property.mapOnly && <div className="mobile-property-actions">
          {property.exterior && <button className="platform-primary" onClick={exploreBuilding}>Explore Property</button>}
          {property.interiorModel ? <button className="platform-secondary" onClick={()=>openTour('walk')}><Building2 size={16}/> Explore Interior</button> : <button className="platform-secondary" disabled><Building2 size={16}/> Interior view — Coming soon</button>}
          <button className="platform-secondary" onClick={viewPropertyDetails}>Property Details</button>
        </div>}
        <Details {...{property,inside,level}} expanded={propertyPage} onLevel={setLevel} onEnter={()=>enterInterior()} onExterior={()=>setInside(false)} onInspect={inspectBuilding}/>
      </> : <>
          <label className="portfolio-search"><Search size={16}/><input type="search" placeholder="Search property or address" aria-label="Search properties" value={search} onChange={event=>setSearch(event.target.value)}/></label>
          <div className="portfolio-quick-filters" aria-label="Portfolio status filters">
            <button aria-pressed={portfolioFilter==='all'} onClick={()=>setPortfolioFilter('all')}>All 13</button>
            <button aria-pressed={portfolioFilter==='hot'} onClick={()=>setPortfolioFilter('hot')}>Hot properties</button>
          </div>
          <div className="portfolio-select-filters" aria-label="Real estate filters">
            <label>Property type<select value={propertyTypeFilter} onChange={event=>setPropertyTypeFilter(event.target.value)}><option value="all">All types</option><option value="Office">Office</option><option value="Flex Industrial">Flex industrial</option><option value="Specialty">Specialty</option></select></label>
            <label>Transaction<select value={transactionFilter} onChange={event=>setTransactionFilter(event.target.value)}><option value="all">All deals</option><option value="lease">For lease</option><option value="sale-lease">Sale / lease</option></select></label>
          </div>
          <div className="portfolio-results-meta"><strong>{matches.length} properties</strong><span>Exterior portfolio</span></div>
          <ul className="portfolio-cards">{matches.map(item=>{
            const propertyModel=data.properties.find(property=>property.id===(item.propertyId ?? item.id))
            const propertyId=propertyModel?.id
            const photo=item.photo || propertyModel?.photo
            const isHot=['The Live Oak Building','8845 Red Oak Boulevard','Three Resource Square'].includes(item.name)
            return <li key={item.id} className="portfolio-property-card">
              {photo && <img src={photo} alt={`Exterior view of ${item.name}`} loading="eager"/>}
              <div className="portfolio-property-content">
                <div className="portfolio-property-status"><span>{item.propertyType ?? item.type}</span>{isHot && <b>Hot</b>}</div>
                {propertyId ? <strong><button type="button" className="portfolio-property-name"
                  onClick={()=>chooseProperty(propertyId)}>{item.name}</button></strong> : <strong>{item.name}</strong>}
                <p>{item.address}</p>
                {item.space && <small>{item.space}</small>}
                <div className="portfolio-property-actions">
                  {propertyId ? <button type="button" className="platform-primary" onClick={()=>chooseProperty(propertyId)}>{propertyModel.mapOnly ? 'View on map' : 'Exterior'}</button> : <button type="button" className="platform-secondary" disabled>Exterior view soon</button>}
                  {propertyModel?.interiorModel ? <button type="button" className="platform-secondary" onClick={()=>{chooseProperty(propertyId,true);setMode('property-page');setInteriorView('walk');setLevel(1);setInside(true)}}>Interior</button> : <span>Interior <b>Coming soon</b></span>}
                </div>
              </div>
            </li>
          })}</ul>
          {!matches.length && <p className="facility-empty">No matching properties.</p>}
        </>}
      </div>
    </aside>}
  </div>

  return <div className={`explorer ${showInterior ? 'is-interior' : ''}`}>
    <SiteNavigation onHome={back} onBack={goBack} onExplore={browseProperties} properties={data.properties} listings={data.listings ?? []} listingSnapshot={data.listingSnapshot}/>
    <div className="explorer-content" ref={content}>
      {mapWorkspace}
      {propertyPage && <div className="explorer-property-page" ref={propertyDetails} tabIndex={-1} aria-label={`${property.name} details`}>
        <Suspense fallback={<div className="portfolio-loading" role="status">Loading property details…</div>}>
          <LegacyProperty key={property.id} embedded property={property} onInspect={inspectBuilding}/>
        </Suspense>
      </div>}
    </div>
  </div>
}

export default function Platform() {
  const [entered,setEntered] = useState(() => new URLSearchParams(location.search).get('view')==='map')
  const [initialPropertyId,setInitialPropertyId] = useState(null)
  const [introVisible,setIntroVisible] = useState(!entered)
  const [mapReady,setMapReady] = useState(false)
  const {data,error,retry} = usePortfolio()
  const onMapReady = useCallback(()=>setMapReady(true),[])
  function close() {
    setEntered(false)
    setInitialPropertyId(null)
    setMapReady(false)
    setIntroVisible(true)
    if (new URLSearchParams(location.search).get('view')==='map') history.replaceState(null,'',location.pathname)
  }
  if (new URLSearchParams(location.search).get('view')==='details') return <><a className="legacy-return" href="/"><ArrowLeft size={17}/> Back</a><Suspense fallback={<main className="portfolio-loading" role="status">Loading property details…</main>}><LegacyProperty/></Suspense></>
  return <>
    {entered && (error ? <main className="portfolio-loading" role="alert"><h1>Property inventory unavailable</h1><button className="platform-primary" onClick={retry}>Retry loading data</button><button onClick={close}>Back to introduction</button></main> :
      data ? <div inert={introVisible}><Explorer data={data} back={close} onMapReady={onMapReady} initialPropertyId={initialPropertyId}/></div> :
      <main className="portfolio-loading" role="status">Loading the verified property inventory…</main>)}
    {introVisible && <Intro properties={data?.properties} listings={data?.listings} listingSnapshot={data?.listingSnapshot} enter={propertyId=>{setInitialPropertyId(propertyId);setEntered(true)}} entering={entered} leaving={entered && (mapReady || error)} onLeave={()=>setIntroVisible(false)}/>}
  </>
}
