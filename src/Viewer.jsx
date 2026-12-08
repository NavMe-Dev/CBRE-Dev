import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { Environment, Lightformer, OrbitControls, useGLTF } from '@react-three/drei'
import { Box3, Color, Mesh, Vector3 } from 'three'
import { Building2, Compass, Layers3, Maximize, Minimize, Minus, Plus, RotateCcw } from 'lucide-react'
import { amenities, brochure, sublease } from './data'
import {SatelliteGrade,TimeControls,useSolarTimeline} from './TimeControls'
import {atmosphereFor} from './three/atmosphere'

const InteriorTour = lazy(()=>import('./three/Experience3D.jsx'))
const SiteMap = lazy(()=>import('./geospatial/EsriMap.jsx'))
const spots = [
  { ...amenities[0], position: [5.9, 2.7, 20.4], camera: [43, 25, 77] },
  { ...amenities[1], position: [18.5, 0, 33.5], camera: [60, 43, 81] },
]
const noSpots = []
const initialCamera = new Vector3(-70, 41, 77)
const initialTarget = new Vector3(0, 4, 3)
const floorAccent = new Color('#eba851')

class ViewerBoundary extends Component {
  state = {failed:false}
  static getDerivedStateFromError() { return {failed:true} }
  render() {
    if (this.state.failed) return <div className="viewer-loading" role="alert"><div><p>The 3D model couldn’t load. Check WebGL support or try again.</p><button className="button dark" onClick={this.props.onRetry}>Retry 3D viewer</button></div></div>
    return this.props.children
  }
}

function Building({floor, focus, choose, modelPath, hotspots, onFloorClick}) {
  const {scene} = useGLTF(modelPath)
  const invalidate = useThree(state=>state.invalidate)
  const focusedSpot=hotspots.find(item=>item.id===focus)
  const focusBounds=focusedSpot && new Box3().setFromCenterAndSize(
    new Vector3(...focusedSpot.position),
    new Vector3(...(focusedSpot.radii ?? [4,2.5,2.5])).multiplyScalar(2)
  )
  const [model] = useState(() => {
    const copy = scene.clone(true)
    copy.traverse(node => {
      if (node instanceof Mesh) {
        node.castShadow = !['Parking','Landscaping'].includes(node.parent?.name ?? '') || node.material.name.startsWith('leaves')
        node.receiveShadow = true
        node.material = node.material.clone()
        node.material.userData.baseColor = node.material.color.clone()
      }
    })
    return copy
  })
  useEffect(() => () => model.traverse(node => {
    if (node instanceof Mesh) node.material.dispose()
  }), [model])
  useEffect(() => {
    const floorMeshes = new Set()
    if (floor) model.getObjectByName(`Floor_${floor}`)?.traverse(node=>floorMeshes.add(node))
    model.traverse(node => {
      if (!(node instanceof Mesh)) return
      const material = node.material
      const name = node.parent?.name ?? ''
      const selected = floorMeshes.has(node)
      const focused = Boolean(focusBounds?.intersectsBox(new Box3().setFromObject(node)))
      const hotspot = (focus === 'entry' && name.startsWith('Entrance_')) ||
        (focus === 'parking' && name === 'Parking' && material.name === 'stripes') || focused
      material.color.copy(material.userData.baseColor)
      if (selected) material.color.lerp(floorAccent,.58)
      material.emissive.set(selected ? floorAccent : hotspot ? '#e5a65f' : '#000')
      material.emissiveIntensity = selected ? .26 : hotspot ? .28 : 0
    })
    invalidate()
  }, [model, floor, focus, focusBounds, invalidate])

  return <>
    <primitive object={model} onClick={floor>0 && onFloorClick ? event=>{
      if (event.delta>4 || !model.getObjectByName(`Floor_${floor}`)?.getObjectById(event.object.id)) return
      event.stopPropagation()
      onFloorClick(floor)
    } : undefined}/>
    {floor === 0 && hotspots.map(spot => <mesh key={spot.id} position={[...spot.position]} onClick={event => { event.stopPropagation(); choose(spot.id) }}>
      <sphereGeometry args={[.34, 18, 12]} /><meshBasicMaterial color={focus === spot.id ? '#ffd393' : '#b97932'} />
    </mesh>)}
  </>
}

function Scene({floor,focus,choose,action,modelPath,hotspots,solar,onFloorClick}) {
  const light = atmosphereFor(solar)
  const controls = useRef(null)
  const sunRef = useRef(null)
  const invalidate = useThree(state=>state.invalidate)
  const narrow = useThree(state=>state.size.width / state.size.height < 1.25)
  const lastAction = useRef('')
  const sun = solar.direction.map(value=>value*80)
  useEffect(()=>{
    const sunLight=sunRef.current
    if(!sunLight) return
    sunLight.position.fromArray(sun)
    sunLight.target.position.set(0,4,0)
    sunLight.target.updateMatrixWorld()
    sunLight.updateMatrixWorld()
    sunLight.shadow.camera.updateProjectionMatrix()
    sunLight.shadow.needsUpdate=true
    invalidate()
  },[sun.join(','),invalidate])
  useEffect(() => {
    const orbit = controls.current
    if (!orbit) return
    const spot = hotspots.find(item => item.id === focus)
    const key = `${action.sequence}:${focus}:${narrow}`
    if (lastAction.current === key) return
    const focusChanged = lastAction.current.split(':')[1] !== focus
    lastAction.current = key
    if (spot && focusChanged) {
      orbit.object.position.fromArray(spot.camera)
      orbit.target.fromArray(spot.position)
    } else if (action.name === 'in' || action.name === 'out') {
      const offset = orbit.object.position.clone().sub(orbit.target)
      const factor = action.name === 'in' ? .83 : 1.2
      orbit.object.position.copy(orbit.target).add(offset.setLength(Math.max(23, Math.min(190, offset.length() * factor))))
    } else if (action.name === 'rear') {
      orbit.object.position.set(69, 43, -79)
      orbit.target.copy(initialTarget)
    } else {
      orbit.object.position.copy(initialCamera).multiplyScalar(narrow ? 1.32 : 1)
      orbit.target.copy(initialTarget)
    }
    orbit.update()
  }, [action, focus, narrow, hotspots])

  return <>
    <color attach="background" args={['#dce5df']} />
    <ambientLight intensity={.4+.23*light.daylight}/>
    <hemisphereLight args={['#ebf4ff','#58654c',.55+.83*light.daylight]}/>
    <directionalLight ref={sunRef} castShadow position={sun} intensity={light.direct*.52} color="#ffead5" shadow-mapSize={[2048,2048]} shadow-camera-left={-60} shadow-camera-right={60} shadow-camera-top={60} shadow-camera-bottom={-60} shadow-camera-far={180} shadow-normalBias={.05} />
    <Environment resolution={128}>
      <Lightformer intensity={3} color="#c6dcf3" position={[0,5,0]} rotation={[Math.PI/2,0,0]} scale={[16,16,1]} />
      <Lightformer intensity={2} color="#9fb9df" position={[-6,0,5]} scale={[8,4,1]} />
      <Lightformer intensity={1} color="#788c6d" position={[0,-4,5]} scale={[12,4,1]} />
    </Environment>
    <mesh receiveShadow rotation={[-Math.PI / 2,0,0]} position={[0,-1.16,0]}><planeGeometry args={[850,850]} /><meshStandardMaterial color="#b9c8b8" /></mesh>
    <Building {...{floor,focus,choose,modelPath,hotspots,onFloorClick}}/>
    <OrbitControls ref={controls} makeDefault target={initialTarget} enableDamping dampingFactor={.095} minDistance={23} maxDistance={190} maxPolarAngle={Math.PI / 2.03} />
  </>
}

function LoadIndicator() {
  return <div className="viewer-loading" role="status">Loading the architectural model…</div>
}

function ModelReady({onReady,modelPath}) {
  const {scene} = useGLTF(modelPath)
  useEffect(() => {
    if (new Box3().setFromObject(scene).isEmpty()) throw new Error('Empty architectural model')
    onReady()
  }, [scene, onReady])
  return null
}

export default function Viewer({focus,onFocus,property,viewerBack,viewRequest=0}) {
  const [floor,setFloor] = useState(0)
  const [interior,setInterior] = useState(false)
  const [basemap,setBasemap] = useState('satellite')
  const [mapStatus,setMapStatus] = useState('loading')
  const [mapModelReady,setMapModelReady] = useState(false)
  const [imageryStatus,setImageryStatus] = useState('loading')
  const controller = useRef(null)
  const properties = useMemo(()=>[{...property,overlay:property.overlay ?? property.exterior}],[property])
  const {solar,...timeControls} = useSolarTimeline(property)
  const siteView = mapStatus!=='unavailable'
  const original = property.id==='three-resource-square'
  const hotspots = property.amenityTargets
    ? Object.entries(property.amenityTargets).map(([id,target])=>({
      id,title:target.label.replace(/ · approximate$/,''),
      body:target.approximate?'Approximate amenity location shown on the exterior model.':'',
      position:target.point,radii:target.radii,camera:[target.point[0]+34,target.point[1]+24,target.point[2]+38]
    }))
    : original ? spots : noSpots
  const modelPath = property.exterior
  const exteriorButton = useRef(null)
  const needsExteriorFocus = useRef(false)
  const handledViewRequest = useRef(0)
  const [action, setAction] = useState({name:'reset',sequence:0})
  const [retry, setRetry] = useState(0)
  const [ready, setReady] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [panelFullscreen, setPanelFullscreen] = useState(false)
  const frame = useRef(null)
  const markReady = useCallback(() => setReady(true), [])

  useEffect(() => {
    const changed = () => setExpanded(document.fullscreenElement === frame.current)
    const escape = event => {
      if (event.key==='Escape' && panelFullscreen) {
        event.preventDefault()
        setPanelFullscreen(false)
      }
    }
    document.addEventListener('fullscreenchange', changed)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('fullscreenchange', changed)
      document.removeEventListener('keydown', escape)
    }
  }, [panelFullscreen])

  async function fullscreen() {
    if (panelFullscreen) { setPanelFullscreen(false); return }
    if (expanded) { await document.exitFullscreen(); return }
    try {
      if (!frame.current?.requestFullscreen) { setPanelFullscreen(true); return }
      await frame.current.requestFullscreen()
    } catch {
      setPanelFullscreen(true)
    }
  }

  const activeFloor = focus ? 0 : floor
  const spot = hotspots.find(item => item.id === focus)
  useEffect(()=>{
    if (interior || !controller.current || mapStatus!=='ready') return
    const requested = handledViewRequest.current!==viewRequest
    handledViewRequest.current = viewRequest
    if (requested || (spot && mapModelReady)) controller.current.flyTo(property,false,undefined,{
      point:spot?.position,feature:spot?.id,featureLabel:spot?.title,focusRadii:spot?.radii
    })
  },[interior,spot,mapStatus,mapModelReady,property,viewRequest])
  function showInterior(selectedFloor=activeFloor || 1) {
    onFocus('')
    setFloor(selectedFloor)
    setInterior(true)
  }
  function showExterior() {
    needsExteriorFocus.current = true
    if (siteView) {
      setMapStatus('loading')
      setMapModelReady(false)
      setImageryStatus('loading')
    }
    setInterior(false)
  }
  useEffect(()=>{
    if (!viewerBack || !interior) return
    viewerBack.current = showExterior
    return ()=>{viewerBack.current = null}
  },[interior,viewerBack,siteView])
  useEffect(()=>{
    if (interior || !needsExteriorFocus.current || !exteriorButton.current) return
    needsExteriorFocus.current = false
    exteriorButton.current?.focus({preventScroll:true})
  },[interior,mapStatus,ready])
  function changeBasemap(next) {
    if (next===basemap) return
    setImageryStatus('loading')
    setBasemap(next)
  }
  function camera(name) {
    if (name==='reset' || name==='rear') onFocus('')
    if (siteView) {
      if (name==='in' || name==='out') controller.current?.zoom(name==='in' ? .2 : -.25)
      else controller.current?.flyTo(property,false,undefined,{heading:name==='rear' ? 180 : 0})
    } else {
      setAction(previous => ({name,sequence:previous.sequence+1}))
    }
  }
  const tools = [
    {label:'Zoom in', icon:Plus, run:()=>camera('in')},
    {label:'Zoom out', icon:Minus, run:()=>camera('out')},
    {label:'Rear view', icon:Compass, run:()=>camera('rear')},
    {label:'Reset camera', icon:RotateCcw, run:()=>camera('reset')},
    {label:expanded || panelFullscreen ? 'Exit full screen' : 'Full screen', icon:expanded || panelFullscreen ? Minimize : Maximize, run:fullscreen},
  ]

  return <div ref={frame} className={`viewer ${panelFullscreen ? 'viewer-expanded' : ''}`}>
    {interior ? <section className="viewer-interior-panel" aria-label="Interior tour">
      <div className="viewer-interior-toolbar">
        <button className="button dark" type="button" onClick={showExterior}><Building2 size={17}/> Back to Exterior</button>
        <button className="viewer-fullscreen-toggle" type="button" aria-label={expanded || panelFullscreen ? 'Exit full screen' : 'Full screen'} onClick={fullscreen}>{expanded || panelFullscreen ? <Minimize size={19}/> : <Maximize size={19}/>}</button>
      </div>
      <div className="viewer-interior-timing"><TimeControls {...timeControls}/></div>
      <div className="viewer-interior-stage">
        <Suspense fallback={<LoadIndicator/>}>
          <InteriorTour {...{property,solar}} interior level={floor} onLevel={setFloor} onReady={markReady}/>
        </Suspense>
      </div>
      <p className="viewer-interior-note">Conceptual interior · illustrative layout and furnishings</p>
    </section> : <>
      <div className="viewer-floor-bar">
        <div className="viewer-label"><Building2 size={19}/> Building levels</div>
        <div className="pills" aria-label="Select building floor">{Array.from({length:property.floorCount+1},(_,index)=>index).map(value => <button key={value} aria-pressed={activeFloor === value} onClick={() => {onFocus('');setFloor(value)}}>{value ? `Floor ${value}` : 'All floors'}</button>)}</div>
        {hotspots.length>0 && <div className="viewer-hotspots pills" aria-label="Property amenities">{hotspots.map(item => <button key={item.id} aria-pressed={item.id === focus} onClick={() => onFocus(item.id === focus ? '' : item.id)}>{item.title}</button>)}</div>}
      </div>
      <div className={`viewer-stage ${siteView ? 'viewer-site-stage' : ''}`}>
        {siteView ? <>
          <Suspense fallback={<LoadIndicator/>}>
            <SiteMap {...{properties,property,solar,controller,basemap}} selected={property.id} showNearby={false} level={activeFloor} onFloorClick={showInterior}
              onStatus={setMapStatus} onImageryStatus={setImageryStatus} onModelReady={()=>setMapModelReady(true)} onModelError={()=>setMapStatus('unavailable')}/>
          </Suspense>
          {basemap==='satellite' && <SatelliteGrade solar={solar}/>}
          <div className="map-layer-switch" aria-label="Map layers">
            <button aria-pressed={basemap==='street'} onClick={()=>changeBasemap('street')}>Map</button>
            <button aria-pressed={basemap==='satellite'} onClick={()=>changeBasemap('satellite')}>Satellite</button>
          </div>
          {imageryStatus!=='ready' && <p className="map-note viewer-site-note" role="status">
            {imageryStatus==='unavailable' ? 'Map imagery is unavailable.' : 'Loading map imagery…'}
          </p>}
        </> : <ViewerBoundary key={retry} onRetry={() => {useGLTF.clear(modelPath); setReady(false); setRetry(value => value + 1)}}>
          <Suspense fallback={<LoadIndicator />}>
            <ModelReady onReady={markReady} modelPath={modelPath}/>
            <Canvas shadows frameloop="demand" aria-label={`Interactive conceptual exterior of ${property.name}`} dpr={[1,matchMedia('(pointer:coarse)').matches ? 1.15 : 1.6]} camera={{position:initialCamera.toArray(), fov:43, near:.2, far:420}} fallback={<div className="viewer-loading">WebGL is unavailable on this device.</div>}>
              <Scene floor={activeFloor} focus={focus} choose={onFocus} onFloorClick={property.interiorModel ? showInterior : undefined} {...{action,modelPath,hotspots,solar}} />
            </Canvas>

          </Suspense>
        </ViewerBoundary>}
        <TimeControls {...timeControls}/>
        {(siteView ? mapStatus==='ready' : ready) && property.interiorModel && <button ref={exteriorButton} className="button dark viewer-interior" type="button" onClick={()=>showInterior()}>
          <Layers3 size={17}/> Explore Interior
        </button>}
        {(siteView ? mapStatus==='ready' : ready) && <><div className="viewer-tools" aria-label="Camera controls">{tools.map(({label,icon:Icon,run}) => <button key={label} type="button" title={label} aria-label={label} onClick={run}><Icon size={19}/></button>)}</div>
        <div className="viewer-help">Drag to rotate · Pinch or scroll to zoom · Two-finger drag or right-drag to pan</div></>}
      </div>
      <div className="viewer-footer">
        <div className="viewer-detail" aria-live="polite">
          <strong>{spot?.title ?? (activeFloor ? `Floor ${activeFloor} · highlighted` : 'Reference-based exterior')}</strong>
          <p>{spot?.body ?? (original && activeFloor === 1 ? 'The official listing describes lobby exposure on the ground floor. The archived brochure shows selected suite layouts.' : activeFloor ? 'The highlighted floor is shown in context with the rest of the building.' : original ? 'Select a level or an exterior hotspot to inspect the property.' : 'Select a level to highlight it.')}</p>
          {original && activeFloor === 1 && <a href={`${brochure}#page=2`} target="_blank" rel="noreferrer">View historical Floor 1 plans</a>}
          {original && activeFloor >= 3 && <a href={sublease} target="_blank" rel="noreferrer">Find the historical sublease flyer</a>}
          {original && activeFloor === 2 && <p>A verified Floor 2 plan is unavailable.</p>}
        </div>
      </div>
    </>}
  </div>
}
