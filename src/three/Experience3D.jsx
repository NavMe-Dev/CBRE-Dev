import {Component,Suspense,useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {Canvas,useFrame,useThree} from '@react-three/fiber'
import {Environment,Lightformer,OrbitControls,useGLTF} from '@react-three/drei'
import {Color,MathUtils,Mesh,Plane,Vector3} from 'three'
import gsap from 'gsap'
import {ChevronDown,ChevronLeft,ChevronRight,ChevronUp,Compass,RotateCcw} from 'lucide-react'
import {fixedWalls,objects,rooms} from './layout'
import FloorPlan,{roomBounds} from './FloorPlan'
import Atmosphere,{scenePalette} from './DaylightSky.jsx'
import {atmosphereFor} from './atmosphere'
import {reducedMotion} from '../geospatial/settings'

const obstacles = [...fixedWalls,...objects]
const resetView = [-66,38,72]
const arrival = {x:0,z:4.6,yaw:0,pitch:0}
const keys = {w:'forward',arrowup:'forward',s:'back',arrowdown:'back',a:'left',arrowleft:'left',d:'right',arrowright:'right'}
const allowed = (x,z) => !obstacles.some(([ox,oz,w,d]) => Math.abs(x-ox)<w/2+.27 && Math.abs(z-oz)<d/2+.27) && Math.abs(x)<7.72 && Math.abs(z)<5.72

class ModelBoundary extends Component {
  state = {failed:false}
  static getDerivedStateFromError() { return {failed:true} }
  render() {
    if (this.state.failed) return <SceneMessage onReady={this.props.onReady}>The local 3D model could not load. You can return to the map or try again.
      <button onClick={this.props.retry}>Retry model</button>
    </SceneMessage>
    return this.props.children
  }
}

function Model({url,interior,level,theme,view,daylight}) {
  const {scene} = useGLTF(url)
  const copy = useMemo(() => {
    const root = scene.clone(true)
    const accents = root.getObjectByName('Wall_Accents')
    if (view==='dollhouse' && accents) accents.visible=false
    root.traverse(node => {
      if (!(node instanceof Mesh)) return
      node.castShadow = !['Parking','Landscaping'].includes(node.parent?.name) || node.material.name.startsWith('leaves')
      node.receiveShadow = true
      if (!interior || view==='dollhouse' || ['oak','textile'].includes(node.material.name)) {
        node.material = node.material.clone()
        if (interior && theme === 'stone' && ['oak','textile'].includes(node.material.name)) node.material.color.set(node.material.name === 'oak' ? '#736760' : '#605b70')
        else if (level % 2 === 0 && node.material.name === 'textile') node.material.color.set('#456879')
        node.userData.localMaterial = true
      }
      if (interior && view!=='walk' && ['ceiling','lamp'].includes(node.material.name)) node.visible=false
      if (interior && view==='dollhouse' && node.parent?.name==='Interior_Shell') node.material.clippingPlanes=[new Plane(new Vector3(0,-1,0),1.12)]
    })
    return root
  },[scene,interior,theme,view])
  useEffect(() => () => copy.traverse(node => {if (node.userData.localMaterial) node.material.dispose()}),[copy])
  const invalidate = useThree(state=>state.invalidate)
  useEffect(()=>{
    copy.traverse(node=>{
      if (!(node instanceof Mesh) || !node.material.name.startsWith('glass') || interior) return
      node.material.emissive.set('#ffbb78')
      node.material.emissiveIntensity=(1-daylight)**2*.52
    })
    invalidate()
  },[copy,interior,daylight,invalidate])
  useEffect(() => {
    if (interior) return
    const animation = gsap.timeline({defaults:{duration:reducedMotion()?0:.38},onUpdate:invalidate})
    for (const item of copy.getObjectByName('Building')?.children ?? []) {
      const floor = Number(item.name.replace('Floor_',''))
      const faded = level>0 && (item.name==='Roof' || (floor>0 && floor!==level))
      item.traverse(mesh=>{
        if (!(mesh instanceof Mesh)) return
        mesh.material.transparent = true
        mesh.material.depthWrite = !faded
        mesh.castShadow = !faded
        const opacity = !faded ? 1 : floor>0 && floor<level ? .22 : .07
        animation.to(mesh.material,{opacity},0)
      })
    }
    invalidate()
    return ()=>animation.kill()
  },[copy,interior,level,invalidate])
  return <primitive object={copy} />
}

function Lighting({solar,interior}) {
  const atmosphere=atmosphereFor(solar)
  const palette=scenePalette(atmosphere)
  const {daylight}=atmosphere
  const sun = new Vector3(...solar.direction).multiplyScalar(interior ? 31 : 90)
  const shadowSize = interior ? 15 : 60
  return <>
    <Atmosphere {...{solar,atmosphere,palette}}/>
    <hemisphereLight args={[palette.windowLight,'#857d6f',.14+daylight*(interior ? .64 : 1.16)+atmosphere.twilight*(interior ? .25 : .08)]} />
    <directionalLight castShadow color={palette.sunlight} position={sun} intensity={atmosphere.direct}
      shadow-mapSize={[1024,1024]} shadow-camera-left={-shadowSize} shadow-camera-right={shadowSize}
      shadow-camera-top={shadowSize} shadow-camera-bottom={-shadowSize}
      shadow-camera-far={interior ? 62 : 190} shadow-normalBias={interior ? .028 : .065}
    />
    <directionalLight color="#a4c5ff" position={new Vector3(...solar.moonDirection).multiplyScalar(40)} intensity={atmosphere.moonlight}/>
    <Environment resolution={64} environmentIntensity={.16+daylight*.52}>
      <Lightformer intensity={2} color="#bfdaf7" position={[0,4,-3]} scale={[15,9,1]} />
      <Lightformer intensity={1.3} color="#f3dfb8" position={[-4,1,4]} scale={[6,5,1]} />
    </Environment>
    {interior && <>
      <pointLight position={[0,2.15,4.85]} color={palette.windowLight} intensity={atmosphere.windowBounce} distance={14} decay={2}/>
      {[[0,2.95,2.45],[-5,2.95,-2.5],[5,2.95,-2.5]].map(position =>
        <pointLight key={position[0]} position={position} color="#ffcc93" intensity={atmosphere.furnitureLighting} distance={10} decay={2} />)}
    </>}
  </>
}

function ExteriorCamera({command,level,entryPose}) {
  const orbit = useRef(null)
  const narrow = useThree(state => state.size.width < 600)
  const invalidate = useThree(state=>state.invalidate)
  const running = useRef(null)
  const entered = useRef(false)

  useLayoutEffect(()=>{
    const control=orbit.current
    if(!control) return
    const camera=control.object
    const scale=narrow ? 1.29 : 1
    const start=new Vector3(...(command.kind==='rear' ? [65,38,-73] : resetView)).multiplyScalar(scale)
    const targetHeight=level ? (level-.5)*3.66 : 5
    if(command.kind==='entry' && !entered.current){
      entered.current=true
      const source=entryPose ? new Vector3(...entryPose.position) : new Vector3(0,21,100).multiplyScalar(scale)
      camera.position.copy(source).setLength(Math.max(68,Math.min(188,source.length())))
      camera.position.y+=8
      control.target.set(0,8,0)
      camera.fov=entryPose?.fov ?? 39
      camera.updateProjectionMatrix()
      control.update()
    }
    if(level>0) start.setLength(start.length()*.80)
    const timeline=gsap.timeline({
      defaults:{duration:reducedMotion()?0:command.kind==='entry' ? 1.25 : .72,ease:'power2.inOut'},
      onUpdate:()=>{camera.updateProjectionMatrix();control.update();invalidate()}
    })
    running.current=timeline
    timeline.to(control.target,{y:targetHeight},0)
      .to(camera.position,{x:start.x,y:start.y+(targetHeight-5),z:start.z},0)
      .to(camera,{fov:38},0)
    return ()=>{timeline.kill();running.current=null}
  },[narrow,command,level,entryPose,invalidate])
  return <OrbitControls ref={orbit} enableDamping minDistance={30} maxDistance={238} maxPolarAngle={Math.PI*.493}
    onStart={()=>running.current?.kill()}/>
}

function routeBetween(from,destination) {
  const route = []
  if (Math.abs(from.x) > 2) route.push([from.x,-2.8],[0,-2.8])
  if (Math.abs(destination.x) > 2) route.push([0,-2.8],[destination.x,-2.8])
  route.push([destination.x,destination.z])
  return route
}

function Walker({mode,destination,move,look,level,onRoom,onArrive,playerState}) {
  const {camera} = useThree()
  const previousRoom = useRef('')
  const inProgress = useRef(false)
  const lastLevel = useRef(level)
  useEffect(() => {
    if (lastLevel.current === level) return
    lastLevel.current = level
    Object.assign(playerState.current,arrival)
  },[level,playerState])
  useEffect(() => {
    if (!destination) return
    const player = playerState.current
    const timeline = gsap.timeline({onComplete:() => {inProgress.current = false;onArrive()}})
    inProgress.current = true
    let x = player.x
    let z = player.z
    const animate = !reducedMotion()
    for (const [toX,toZ] of routeBetween(player,destination)) {
      const distance = Math.hypot(toX-x,toZ-z)
      if (distance < .05) continue
      const heading = Math.atan2(-(toX-x),-(toZ-z))
      timeline.to(player,{x:toX,z:toZ,duration:animate ? Math.min(2,distance/3.4) : 0,ease:'power1.inOut'})
      timeline.to(player,{yaw:heading,pitch:0,duration:animate ? .3 : 0},'<')
      x=toX
      z=toZ
    }
    timeline.to(player,{yaw:destination.yaw,pitch:0,duration:animate ? .5 : 0})
    return () => {timeline.kill();inProgress.current = false}
  },[destination,level,mode,onArrive,playerState])

  useFrame((_,delta) => {
    const player = playerState.current
    if (mode === 'walk' && !inProgress.current) {
      const horizontal = (move.current.has('right') ? 1 : 0)-(move.current.has('left') ? 1 : 0)
      const vertical = (move.current.has('forward') ? 1 : 0)-(move.current.has('back') ? 1 : 0)
      const speed = Math.min(delta,.045)*3.05 / (Math.hypot(horizontal,vertical)||1)
      player.yaw -= look.current.x*.004
      player.pitch = MathUtils.clamp(player.pitch-look.current.y*.004,-1.13,1.13)
      look.current.x=0
      look.current.y=0
      const x = player.x+(horizontal*Math.cos(player.yaw)-vertical*Math.sin(player.yaw))*speed
      const z = player.z+(-horizontal*Math.sin(player.yaw)-vertical*Math.cos(player.yaw))*speed
      if (allowed(x,player.z)) player.x=x
      if (allowed(player.x,z)) player.z=z
    }
    camera.position.set(player.x,1.61,player.z)
    camera.rotation.set(player.pitch,player.yaw,0,'YXZ')
    const room = rooms.find(item => Math.hypot(item.x-player.x,item.z-player.z)<1.37)?.id ?? ''
    if (room !== previousRoom.current) {
      previousRoom.current = room
      onRoom(room)
    }
  })
  return null
}

function Viewport({property,interior,solar,mode,level,destination,move,look,command,onRoom,onArrive,view,selected,playerState,entryPose,onReady}) {
  const url = interior ? property.interiorModel : property.exterior
  useGLTF(url)
  return <Canvas key={view} onCreated={({gl})=>{gl.localClippingEnabled=true}} shadows="percentage" dpr={[1,1.45]} frameloop={interior && view==='walk' ? 'always' : 'demand'}
    camera={{position:interior ? (view==='walk' ? [0,1.61,4.5] : view==='dollhouse' ? [12,15,16] : [0,21,8]) : resetView, fov:interior ? 67 : 38,near:.05,far:550}}
    fallback={<SceneMessage onReady={onReady}>WebGL is unavailable on this device.</SceneMessage>}>
    <FirstFrame onReady={onReady}/>
    <Lighting solar={solar} interior={interior} />
    <Model url={url} interior={interior} level={level} theme={property.theme} view={view} daylight={solar.daylight}/>
    {interior ? <>
      {view==='walk' && <mesh receiveShadow position={[0,-.13,7.8]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[29,13]} /><meshStandardMaterial color="#657366" /></mesh>}
      {view==='walk' ? <Walker mode={mode} destination={destination} move={move} look={look} level={level} onRoom={onRoom} onArrive={onArrive} playerState={playerState} /> : <>
        <OrbitControls makeDefault enableDamping minDistance={6} maxDistance={45} maxPolarAngle={Math.PI*.39}/>
        {selected && <RoomHighlight id={selected}/>}
      </>}
    </> : <>
      <mesh receiveShadow position={[0,-1.14,0]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[330,330]} /><meshStandardMaterial color="#879a83" /></mesh>
      <ExteriorCamera command={command} level={level} entryPose={entryPose}/>
    </>}
  </Canvas>
}

function FirstFrame({onReady}) {
  const frame=useRef(null)
  useFrame(()=>{
    if(frame.current==null) frame.current=requestAnimationFrame(onReady)
  })
  useEffect(()=>()=>{cancelAnimationFrame(frame.current);frame.current=null},[])
  return null
}

function SceneMessage({onReady,children}) {
  useEffect(onReady,[onReady])
  return <div className="map-status" role="alert">{children}</div>
}

export function preloadExterior(url) {
  if(url) useGLTF.preload(url)
}

function RoomHighlight({id}) {
  const [x,z,width,depth]=roomBounds[id]
  return <mesh position={[x,.08,z]} rotation={[-Math.PI/2,0,0]}>
    <planeGeometry args={[width,depth]}/><meshBasicMaterial color="#a9eead" transparent opacity={.36} depthWrite={false}/>
  </mesh>
}

export default function Experience3D({property,solar,interior,level,onLevel,onEnter,entryPose,onReady,startWithFloor}) {
  const [view,setView] = useState(startWithFloor ? 'floor' : 'walk')
  const [selected,setSelected] = useState('')
  const activeLevel = interior ? level || 1 : level
  const [mode,setMode] = useState('walk')
  const [destination,setDestination] = useState(null)
  const [tourStep,setTourStep] = useState(null)
  const onArrive=useCallback(()=>setTourStep(step=>step!=null && step+1<rooms.length ? step+1 : null),[])
  useEffect(()=>{if(tourStep!=null)setDestination({...rooms[tourStep]})},[tourStep])
  const [room,setRoom] = useState('')
  const [reload,setReload] = useState(0)
  const [command,setCommand] = useState({kind:'entry'})
  const stage = useRef(null)
  const playerState = useRef({...arrival})
  const move = useRef(new Set())
  const look = useRef({x:0,y:0})
  const drag = useRef(null)

  useEffect(() => {
    if (interior && view==='walk') stage.current?.focus({preventScroll:true})
  },[interior,view])

  useEffect(() => {
    if (!interior || view !== 'walk' || mode !== 'walk') return
    const pressed = move.current
    const keyDown = event => {
      const direction = keys[event.key.toLowerCase()]
      if (!direction || event.altKey || event.metaKey || event.ctrlKey || event.target.closest('input,select,textarea,button,[contenteditable]')) return
      event.preventDefault()
      pressed.add(direction)
    }
    const keyUp = event => pressed.delete(keys[event.key.toLowerCase()])
    const clear = () => pressed.clear()
    window.addEventListener('keydown',keyDown)
    window.addEventListener('keyup',keyUp)
    window.addEventListener('blur',clear)
    return () => {
      clear()
      window.removeEventListener('keydown',keyDown)
      window.removeEventListener('keyup',keyUp)
      window.removeEventListener('blur',clear)
    }
  },[interior,mode,view])

  function selectMode(next) {
    setTourStep(null)
    setDestination(null)
    setMode(next)
    if (next === 'walk') stage.current?.focus({preventScroll:true})
  }
  function changeLevel(next) {
    setTourStep(null)
    setDestination(null)
    Object.assign(playerState.current,arrival)
    onLevel(next)
  }
  const details = rooms.find(item => item.id === (view==='walk' ? room : selected))
  const directions = [
    ['forward','Move forward',ChevronUp],['left','Move left',ChevronLeft],
    ['back','Move backward',ChevronDown],['right','Move right',ChevronRight]
  ]

  return <div className="local-experience">
    {interior && view==='plan' ? <FloorPlan level={activeLevel} selected={selected} onSelect={setSelected}/> :
    <div ref={stage} className="local-stage" tabIndex={interior ? 0 : undefined} aria-label={interior ? 'Interactive conceptual office. Use the walkthrough controls to navigate.' : 'Interactive conceptual exterior'}
      onPointerDown={event => {
        if (!interior || view !== 'walk' || mode !== 'walk') return
        event.currentTarget.focus({preventScroll:true})
        drag.current={x:event.clientX,y:event.clientY}
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerMove={event => {
        if (!drag.current) return
        look.current.x+=event.clientX-drag.current.x
        look.current.y+=event.clientY-drag.current.y
        drag.current={x:event.clientX,y:event.clientY}
      }}
      onLostPointerCapture={() => {drag.current=null}}
    >
      <ModelBoundary key={reload} onReady={onReady} retry={() => {useGLTF.clear(interior ? property.interiorModel : property.exterior);setReload(n=>n+1)}}>
        <Suspense fallback={<div className="map-status" role="status">Loading 3D geometry…</div>}>
          <Viewport {...{property,interior,solar,mode,destination,move,look,command,view,selected,onArrive,playerState,entryPose,onReady}} level={activeLevel} onRoom={setRoom} />
        </Suspense>
      </ModelBoundary>
    </div>}
    {!interior && <div className="building-levels overlay-panel" aria-label="Building floors">
      <strong>Building floors</strong>
      {[0,...Array.from({length:property.floorCount},(_,index)=>property.floorCount-index)].map(floor=><button key={floor} aria-pressed={floor===level} onClick={()=>onLevel(floor)}>{floor ? `Floor ${floor}` : 'All floors'}</button>)}
      {level>0 && <button className="platform-primary" onClick={onEnter}>Enter Floor {level}</button>}
    </div>}
    {!interior ? <div className="local-actions overlay-panel">
      <button onClick={() => setCommand({kind:'front'})} aria-label="Reset exterior camera"><RotateCcw size={17}/> Reset view</button>
      <button onClick={() => setCommand({kind:'rear'})}><Compass size={17}/> Rear elevation</button>
    </div> : <>
      <div className="walk-panel overlay-panel">
        <div className="walk-heading"><div><strong>Floor explorer</strong><span className="walk-property">{property.name}</span></div></div>
        <div className="view-switch" aria-label="Floor viewing mode">{[['plan','2D plan'],['floor','3D floor'],['dollhouse','Dollhouse'],['walk','Walkthrough']].map(([key,label])=><button key={key} aria-pressed={view===key} onClick={()=>{setTourStep(null);setDestination(null);setView(key)}}>{label}</button>)}</div>
        {view==='walk' && <div className="walk-modes"><button aria-pressed={mode==='guided'} onClick={() => selectMode('guided')}>Guided</button><button aria-pressed={mode==='walk'} onClick={() => selectMode('walk')}>First person</button></div>}
        <label className="floor-picker">Floor<select value={activeLevel} onChange={event => changeLevel(Number(event.target.value))}>
          {Array.from({length:property.floorCount},(_,index) => <option key={index} value={index+1}>Floor {index+1}</option>)}
        </select></label>
        {view==='walk' && mode==='guided' && <button onClick={()=>{if(tourStep==null)setTourStep(0);else {setTourStep(null);setDestination(null)}}}>{tourStep==null?'Start guided tour':'Stop guided tour'}</button>}
        {view==='walk' && (mode === 'guided' ? <div className="destinations" aria-label="Guided destinations">{rooms.map(item =>
          <button key={item.id} aria-pressed={destination?.id===item.id} onClick={() => {setTourStep(null);setDestination({...item})}}>{item.label}</button>)}</div> :
          <p className="walk-instruction">WASD or movement buttons. Drag to look around.</p>)}
      </div>
      {view==='walk' && mode==='walk' && <div className="walk-arrows" aria-label="Movement controls">{directions.map(([direction,label,Icon]) =>
        <button key={direction} aria-label={label}
          onPointerDown={event => {event.currentTarget.setPointerCapture(event.pointerId);move.current.add(direction)}}
          onLostPointerCapture={() => move.current.delete(direction)}
          onKeyDown={event => {if (['Enter',' '].includes(event.key)) move.current.add(direction)}}
          onKeyUp={() => move.current.delete(direction)} onBlur={() => move.current.delete(direction)}
        ><Icon size={19}/></button>)}</div>}
      {details && <div className="room-detail overlay-panel" aria-live="polite"><strong>{details.label}</strong><span>{details.detail}</span>{view!=='walk' && <button onClick={()=>{setMode('guided');setDestination({...details});setView('walk')}}>Enter room</button>}</div>}
    </>}
  </div>
}
