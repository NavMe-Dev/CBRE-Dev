import {useEffect,useRef,useState} from 'react'
import {MapPin,X} from 'lucide-react'
import {googleMapId} from './settings'
import {distanceKm,directionsLink} from './math'
import {loadGoogleMaps,placeTypes,searchNearby} from '../services/googlePlaces'

export default function GoogleNearby({property,radius,close}) {
  const [zoom,setZoom]=useState(14)
  const [type,setType]=useState('restaurant')
  const [query,setQuery]=useState('')
  const [records,setRecords]=useState([])
  const [selected,setSelected]=useState(null)
  const [status,setStatus]=useState('loading')
  const host=useRef(null)
  const runtime=useRef(null)
  const request=useRef(0)
  const [category,icon]=placeTypes[type]
  const visible=records.filter(place=>`${place.name} ${place.address??''}`.toLowerCase().includes(query.trim().toLowerCase()))

  useEffect(()=>{
    let alive=true
    let zoomListener
    loadGoogleMaps().then(async maps=>{
      const [{Map},{AdvancedMarkerElement},{Place}]=await Promise.all(['maps','marker','places'].map(library=>maps.importLibrary(library)))
      if(!alive)return
      const map=new Map(host.current,{center:{lat:property.lat,lng:property.lng},zoom:14,mapId:googleMapId,gestureHandling:matchMedia('(pointer:coarse)').matches ? 'greedy' : 'auto',streetViewControl:false,mapTypeControl:false,fullscreenControl:false})
      runtime.current={maps,map,AdvancedMarkerElement,Place}
      zoomListener=map.addListener('zoom_changed',()=>{if(alive)setZoom(map.getZoom()??14)})
      setStatus('ready')
    }).catch(()=>{if(alive)setStatus('failed')})
    return ()=>{alive=false;request.current++;zoomListener?.remove();runtime.current=null}
  },[property])

  useEffect(()=>{
    const current=runtime.current
    if(!current || status==='loading')return
    const {map,maps,AdvancedMarkerElement}=current
    const scale=14000*Math.pow(2,zoom-14)
    const groups=new Map()
    for(const place of visible) {
      const cell=`${Math.round(place.lat*scale/20)}:${Math.round(place.lng*scale/20)}`
      if(!groups.has(cell)) groups.set(cell,[])
      groups.get(cell).push(place)
    }
    const markers=[]
    for(const group of groups.values()){
      const place=group[0]
      const pin=document.createElement('span')
      pin.className='google-place-pin'
      pin.textContent=group.length>1?String(group.length):icon
      const marker=new AdvancedMarkerElement({map,position:{lat:place.lat,lng:place.lng},content:pin,title:group.length>1?`${group.length} nearby places`:place.name})
      marker.addListener('click',()=>{
        if(group.length===1){setSelected(place);return}
        const bounds=new maps.LatLngBounds()
        group.forEach(item=>bounds.extend({lat:item.lat,lng:item.lng}))
        map.fitBounds(bounds,70)
      })
      markers.push(marker)
    }
    return ()=>markers.forEach(marker=>{marker.map=null;maps.event.clearInstanceListeners(marker)})
  },[records,query,icon,status,zoom])

  async function find(event){
    event.preventDefault()
    const current=runtime.current
    if(!current)return
    const id=++request.current
    setSelected(null)
    setStatus('searching')
    try {
      const results=await searchNearby(current.Place,property,type,radius)
      if(request.current!==id)return
      setRecords(results)
      setStatus('complete')
    } catch {
      if(request.current!==id)return
      setRecords([])
      setStatus('search-error')
    }
  }

  return <section className="google-nearby" aria-label="Google Places neighbourhood search">
    <div ref={host} className="google-local-map" aria-label="Google map of nearby places"/>
    <aside className="google-nearby-panel overlay-panel" data-destination={!!selected}>
      <div className="panel-heading"><h2>Nearby places</h2><button aria-label="Close Google Places" onClick={close}><X size={18}/></button></div>
      {status==='loading' && <p role="status">Loading Google Maps…</p>}
      {status==='failed'?<p role="alert">Google Maps could not start.</p>:<>
        <div className="google-nearby-results">
        <form onSubmit={find}>
          <label>Category<select value={type} onChange={event=>{request.current++;setRecords([]);setSelected(null);setType(event.target.value);if(runtime.current)setStatus('ready')}}>{Object.entries(placeTypes).map(([key,[label,symbol]])=><option key={key} value={key}>{symbol} {label}</option>)}</select></label>
          <button className="platform-primary" disabled={['loading','searching'].includes(status)}>{status==='searching'?'Searching…':`Search within ${radius} km`}</button>
        </form>
        <label>Filter results<input type="search" value={query} onChange={event=>setQuery(event.target.value)} /></label>
        {status==='search-error' && <p role="alert">Nearby Search is unavailable. Check the API access and try again.</p>}
        {status==='complete' && !visible.length && <p>No matching places.</p>}
        <ul className="facility-list">{visible.map(place=><li key={place.id}><button onClick={()=>{setSelected(place);runtime.current.map.panTo(place)}}><MapPin size={14}/>{place.name}<span>{distanceKm(property,place).toFixed(1)} km</span></button></li>)}</ul>
        </div>
        {selected && <div className="facility-detail">
          <button className="google-destination-back platform-secondary" onClick={()=>setSelected(null)}>Back to nearby places</button>
          <strong>{selected.name}</strong>
          <p>{category} · {distanceKm(property,selected).toFixed(1)} km straight-line {selected.rating!=null && `· ★ ${selected.rating}`}</p>
          <p>{selected.address}</p>
          {!!selected.hours?.length && <details><summary>Opening hours</summary>{selected.hours.map(day=><p key={day}>{day}</p>)}</details>}
          <a href={directionsLink(property.address,selected.address??selected.name)} target="_blank" rel="noreferrer">Directions</a>
          {selected.link && <a href={selected.link} target="_blank" rel="noreferrer">Google Maps</a>}
          {selected.attributions.map((item,index)=>item.providerURI?<a key={index} href={item.providerURI} target="_blank" rel="noreferrer">{item.provider}</a>:<span key={index}>{item.provider}</span>)}
        </div>}
      </>}
    </aside>
  </section>
}
