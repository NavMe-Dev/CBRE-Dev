import {useEffect,useRef,useState} from 'react'
import {mapsKey} from './settings'
import {mapsLink} from './math'

export const facilitySymbols = {Education:'◆',Transit:'▣',Healthcare:'✚',Shopping:'●'}
let mapsPromise
let rejectAuthentication

function loadMaps() {
  if (window.google?.maps?.Map && mapsPromise) return mapsPromise
  if (mapsPromise) return mapsPromise
  mapsPromise = new Promise((resolve,reject) => {
    const script = document.createElement('script')
    const timer = setTimeout(() => failed(),15000)
    const cleanup = () => { clearTimeout(timer); delete window.cbreMapsLoaded }
    const failed = () => { cleanup(); script.remove(); mapsPromise = undefined; reject(new Error('Google Maps could not load')) }
    window.gm_authFailure = () => {
      rejectAuthentication?.()
      failed()
    }
    window.cbreMapsLoaded = () => { cleanup(); resolve(window.google.maps) }
    const params = new URLSearchParams({key:mapsKey,callback:'cbreMapsLoaded',loading:'async',v:'weekly'})
    script.src = `https://maps.googleapis.com/maps/api/js?${params}`
    script.async = true
    script.onerror = failed
    document.head.append(script)
  })
  return mapsPromise
}

export function GoogleEmbed({property,facility,satellite = false}) {
  const target = facility?.address ?? property.address
  return <iframe
    className="google-embed" title={satellite ? 'Google satellite map' : 'Google flat neighbourhood map'}
    src={`https://maps.google.com/maps?q=${encodeURIComponent(target)}&z=${facility ? 15 : 13}${satellite ? '&t=k' : ''}&output=embed`}
    referrerPolicy="strict-origin-when-cross-origin" allowFullScreen
  />
}

export default function NeighbourhoodMap({property,facilities,radius,facility,onFacility}) {
  const node = useRef(null)
  const state = useRef(null)
  const [status,setStatus] = useState(mapsKey ? 'loading' : 'embed')

  useEffect(() => {
    if (!mapsKey) return
    let active = true
    const fail = () => { if (active) setStatus('embed') }
    rejectAuthentication = fail
    loadMaps().then(maps => {
      if (!active) return
      const map = new maps.Map(node.current,{
        center:{lat:property.lat,lng:property.lng}, zoom:13,
        mapTypeId:'roadmap', tilt:0, heading:0, fullscreenControl:false,
        streetViewControl:false, mapTypeControl:false, clickableIcons:false, gestureHandling:'greedy'
      })
      state.current = {maps,map,graphics:[]}
      setStatus('ready')
    }).catch(fail)
    return () => {
      active = false
      rejectAuthentication = null
      if (state.current) {
        for (const item of state.current.graphics) item.setMap(null)
        state.current = null
      }
    }
  },[]) // A single map instance survives changes to the selected property.

  useEffect(() => {
    if (status !== 'ready' || !state.current) return
    const {maps,map,graphics} = state.current
    for (const item of graphics.splice(0)) item.setMap(null)
    const center = {lat:property.lat,lng:property.lng}
    const circle = new maps.Circle({
      map,center,radius:radius*1000,strokeColor:'#007056',strokeOpacity:.8,strokeWeight:2,
      fillColor:'#57ab7a',fillOpacity:.11,clickable:false
    })
    graphics.push(circle)

    class SiteMarker extends maps.OverlayView {
      constructor(item,isProperty) {
        super()
        this.item = item
        this.isProperty = isProperty
        this.setMap(map)
      }
      onAdd() {
        this.button = document.createElement(this.isProperty ? 'span' : 'button')
        this.button.className = 'flat-map-marker'
        if (this.item.id === facility?.id) this.button.dataset.active = 'true'
        this.button.title = this.item.name
        this.button.setAttribute('aria-label',this.item.name)
        this.button.textContent = this.isProperty ? '⌂' : facilitySymbols[this.item.category]
        if (!this.isProperty) {
          this.button.type = 'button'
          this.button.addEventListener('click',() => onFacility(this.item.id))
          maps.OverlayView.preventMapHitsAndGesturesFrom(this.button)
        }
        this.getPanes().overlayMouseTarget.append(this.button)
      }
      draw() {
        const pixel = this.getProjection().fromLatLngToDivPixel(new maps.LatLng(this.item.lat,this.item.lng))
        this.button.style.left = `${pixel.x}px`
        this.button.style.top = `${pixel.y}px`
      }
      onRemove() {this.button?.remove()}
    }

    graphics.push(new SiteMarker(property,true))
    for (const item of facilities) graphics.push(new SiteMarker(item,false))
  },[status,property,facilities,radius,facility,onFacility])

  useEffect(() => {
    if (status !== 'ready') return
    const {map,maps} = state.current
    const center = {lat:property.lat,lng:property.lng}
    const bounds = new maps.Circle({center,radius:radius*1000}).getBounds()
    map.fitBounds(bounds,55)
  },[status,property,radius])

  useEffect(() => {
    if (status === 'ready' && facility) state.current.map.panTo({lat:facility.lat,lng:facility.lng})
  },[status,facility])

  return <>
    <div ref={node} className="flat-map" hidden={status === 'embed'} aria-label="Flat Google neighbourhood map with facility markers" />
    {status === 'loading' && <div className="map-status" role="status">Loading the neighbourhood map…</div>}
    {status === 'embed' && <><GoogleEmbed property={property} facility={facility} />
      <p className="map-status">Google map preview · Radius and categories filter the facility list. <a href={mapsLink(facility?.address ?? property.address)} target="_blank" rel="noreferrer">Open Google Maps</a></p></>}
  </>
}
