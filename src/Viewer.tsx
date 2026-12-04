import { Component, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { Environment, Lightformer, OrbitControls, useGLTF } from '@react-three/drei'
import type { OrbitControls as Controls } from 'three-stdlib'
import { Box3, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import { Building2, Compass, Maximize, Minimize, Minus, Plus, RotateCcw } from 'lucide-react'
import { amenities, brochure, sublease } from './data'

const modelPath = '/models/three-resource-square.glb'
const spots = [
  { ...amenities[0], position: [5.7, 2.3, 14.9] as const, camera: [43, 25, 77] as const },
  { ...amenities[1], position: [13, 0, 25] as const, camera: [60, 43, 81] as const },
]
const initialCamera = new Vector3(-70, 41, 77)
const initialTarget = new Vector3(0, 4, 3)
type CameraAction = {name: string; sequence: number}

class ViewerBoundary extends Component<{children: ReactNode; onRetry: () => void}, {failed: boolean}> {
  state = {failed:false}
  static getDerivedStateFromError() { return {failed:true} }
  render() {
    if (this.state.failed) return <div className="viewer-loading" role="alert"><div><p>The 3D model couldn’t load. Check WebGL support or try again.</p><button className="button dark" onClick={this.props.onRetry}>Retry 3D viewer</button></div></div>
    return this.props.children
  }
}

function Building({floor, focus, choose}: {floor:number; focus:string; choose:(id:string)=>void}) {
  const {scene} = useGLTF(modelPath)
  const [model] = useState(() => {
    const copy = scene.clone(true)
    copy.traverse(node => {
      if (node instanceof Mesh) {
        node.castShadow = !['Parking','Landscaping'].includes(node.parent?.name ?? '') || node.material.name.startsWith('leaves')
        node.receiveShadow = true
        node.material = (node.material as MeshStandardMaterial).clone()
        node.material.userData.baseColor = node.material.color.clone()
      }
    })
    return copy
  })
  useEffect(() => () => model.traverse(node => {
    if (node instanceof Mesh) node.material.dispose()
  }), [model])
  useEffect(() => {
    for (let level = 1; level <= 4; level++) {
      const group = model.getObjectByName(`Floor_${level}`)
      if (group) {
        group.visible = floor === 0 || level === floor
        group.position.y = floor === 0 ? (level - 1) * 3.65 : .15
      }
    }
    const roof = model.getObjectByName('Roof')
    if (roof) roof.visible = floor === 0
    model.traverse(node => {
      if (!(node instanceof Mesh)) return
      const material = node.material as MeshStandardMaterial
      const name = node.parent?.name ?? ''
      const highlighted = (focus === 'entry' && name.startsWith('Entrance_')) ||
        (focus === 'parking' && name === 'Parking' && material.name === 'stripes')
      material.color.copy(material.userData.baseColor)
      material.emissive.set(highlighted ? '#77b87e' : '#000')
      material.emissiveIntensity = highlighted ? .75 : 0
    })
  }, [model, floor, focus])

  return <>
    <primitive object={model} />
    {floor === 0 && spots.map(spot => <mesh key={spot.id} position={[...spot.position]} onClick={event => { event.stopPropagation(); choose(spot.id) }}>
      <sphereGeometry args={[.82, 18, 12]} /><meshBasicMaterial color={focus === spot.id ? '#d8edb9' : '#006952'} />
    </mesh>)}
  </>
}

function Scene({floor, focus, choose, action}: {floor:number; focus:string; choose:(id:string)=>void; action:CameraAction}) {
  const controls = useRef<Controls>(null)
  const narrow = useThree(state => state.size.width / state.size.height < 1.25)
  const lastAction = useRef('')
  useEffect(() => {
    const orbit = controls.current
    if (!orbit) return
    const spot = spots.find(item => item.id === focus)
    const key = `${action.sequence}:${focus}:${floor}:${narrow}`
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
  }, [action, focus, floor, narrow])

  return <>
    <color attach="background" args={['#dce5df']} />
    <ambientLight intensity={.63} />
    <hemisphereLight args={['#ebf4ff','#58654c',1.38]} />
    <directionalLight castShadow position={[-45,65,40]} intensity={1.75} color="#ffead5" shadow-mapSize={[1024,1024]} shadow-camera-left={-60} shadow-camera-right={60} shadow-camera-top={60} shadow-camera-bottom={-60} shadow-camera-far={180} shadow-normalBias={.05} />
    <Environment resolution={128}>
      <Lightformer intensity={3} color="#c6dcf3" position={[0,5,0]} rotation={[Math.PI/2,0,0]} scale={[16,16,1]} />
      <Lightformer intensity={2} color="#9fb9df" position={[-6,0,5]} scale={[8,4,1]} />
      <Lightformer intensity={1} color="#788c6d" position={[0,-4,5]} scale={[12,4,1]} />
    </Environment>
    <mesh receiveShadow rotation={[-Math.PI / 2,0,0]} position={[0,-1.16,0]}><planeGeometry args={[850,850]} /><meshStandardMaterial color="#b9c8b8" /></mesh>
    <Building floor={floor} focus={focus} choose={choose} />
    <OrbitControls ref={controls} makeDefault target={initialTarget} enableDamping dampingFactor={.095} minDistance={23} maxDistance={190} maxPolarAngle={Math.PI / 2.03} />
  </>
}

function LoadIndicator() {
  return <div className="viewer-loading" role="status">Loading the architectural model…</div>
}

function ModelReady({onReady}: {onReady:()=>void}) {
  const {scene} = useGLTF(modelPath)
  useEffect(() => {
    if (new Box3().setFromObject(scene).isEmpty()) throw new Error('Empty architectural model')
    onReady()
  }, [scene, onReady])
  return null
}

export default function Viewer({focus, onFocus}: {focus:string; onFocus:(id:string)=>void}) {
  const [floor, setFloor] = useState(0)
  const [action, setAction] = useState<CameraAction>({name:'reset',sequence:0})
  const [retry, setRetry] = useState(0)
  const [ready, setReady] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [panelFullscreen, setPanelFullscreen] = useState(false)
  const frame = useRef<HTMLDivElement>(null)
  const markReady = useCallback(() => setReady(true), [])

  useEffect(() => {
    const changed = () => setExpanded(document.fullscreenElement === frame.current)
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setPanelFullscreen(false) }
    document.addEventListener('fullscreenchange', changed)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('fullscreenchange', changed)
      document.removeEventListener('keydown', escape)
    }
  }, [])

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
  const spot = spots.find(item => item.id === focus)
  function camera(name: string) {
    if (name === 'reset' || name === 'rear') onFocus('')
    setAction(previous => ({name,sequence:previous.sequence + 1}))
  }
  const tools = [
    {label:'Zoom in', icon:Plus, run:()=>camera('in')},
    {label:'Zoom out', icon:Minus, run:()=>camera('out')},
    {label:'Rear view', icon:Compass, run:()=>camera('rear')},
    {label:'Reset camera', icon:RotateCcw, run:()=>camera('reset')},
    {label:expanded || panelFullscreen ? 'Exit full screen' : 'Full screen', icon:expanded || panelFullscreen ? Minimize : Maximize, run:fullscreen},
  ]

  return <div ref={frame} className={`viewer ${panelFullscreen ? 'viewer-expanded' : ''}`}>
    <div className="viewer-stage">
      <ViewerBoundary key={retry} onRetry={() => {useGLTF.clear(modelPath); setReady(false); setRetry(value => value + 1)}}>
        <Suspense fallback={<LoadIndicator />}>
          <ModelReady onReady={markReady} />
          <Canvas shadows frameloop="demand" aria-label="Interactive conceptual exterior of Three Resource Square" dpr={[1,1.6]} camera={{position:initialCamera.toArray(), fov:43, near:.2, far:420}} fallback={<div className="viewer-loading">WebGL is unavailable on this device.</div>}>
            <Scene floor={activeFloor} focus={focus} choose={onFocus} action={action} />
          </Canvas>
          
        </Suspense>
      </ViewerBoundary>
      {ready && <><div className="viewer-tools" aria-label="Camera controls">{tools.map(({label,icon:Icon,run}) => <button key={label} type="button" title={label} aria-label={label} onClick={run}><Icon size={19}/></button>)}</div>
      <div className="viewer-help">Drag to rotate · Pinch or scroll to zoom · Two-finger drag or right-drag to pan</div></>}
    </div>
    <div className="viewer-footer">
      <div className="viewer-panel">
        <div className="viewer-label"><Building2 size={19} /> Building levels</div>
        <div className="pills" aria-label="Select building floor">{[0,1,2,3,4].map(value => <button key={value} aria-pressed={activeFloor === value} onClick={() => {onFocus('');setFloor(value);setAction(previous => ({name:'reset',sequence:previous.sequence + 1}))}}>{value ? `Floor ${value}` : 'All floors'}</button>)}</div>
        <div className="viewer-hotspots pills" aria-label="Building hotspots">{spots.map(item => <button key={item.id} aria-pressed={item.id === focus} onClick={() => onFocus(item.id === focus ? '' : item.id)}>{item.title}</button>)}</div>
      </div>
      <div className="viewer-detail" aria-live="polite">
        <strong>{spot?.title ?? (activeFloor ? `Floor ${activeFloor} · isolated exterior` : 'Reference-based exterior')}</strong>
        <p>{spot?.body ?? (activeFloor === 1 ? 'The official listing describes lobby exposure on the ground floor. The archived brochure shows selected suite layouts.' : activeFloor ? 'This isolated level shows conceptual exterior geometry.' : 'Select a level or an exterior hotspot to inspect the property.')}</p>
        {activeFloor === 1 && <a href={`${brochure}#page=2`} target="_blank" rel="noreferrer">View historical Floor 1 plans</a>}
        {activeFloor >= 3 && <a href={sublease} target="_blank" rel="noreferrer">Find the historical sublease flyer</a>}
        {activeFloor === 2 && <p>A verified Floor 2 plan is unavailable.</p>}
      </div>
    </div>
  </div>
}
