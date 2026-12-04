import {Component,Suspense,useEffect,useMemo,useRef,useState} from 'react'
import {Canvas,useFrame,useThree} from '@react-three/fiber'
import {Environment,Lightformer,OrbitControls,useGLTF} from '@react-three/drei'
import {Color,MathUtils,Mesh,Vector3} from 'three'
import gsap from 'gsap'
import {ChevronDown,ChevronLeft,ChevronRight,ChevronUp,Compass,RotateCcw} from 'lucide-react'
import {fixedWalls,objects,rooms} from './layout'
import {reducedMotion} from '../geospatial/settings'

const obstacles = [...fixedWalls,...objects]
const resetView = [-66,38,72]
const skyNight = new Color('#102136')
const skyDay = new Color('#aecbe0')
const keys = {w:'forward',arrowup:'forward',s:'back',arrowdown:'back',a:'left',arrowleft:'left',d:'right',arrowright:'right'}
const allowed = (x,z) => !obstacles.some(([ox,oz,w,d]) => Math.abs(x-ox)<w/2+.27 && Math.abs(z-oz)<d/2+.27) && Math.abs(x)<7.72 && Math.abs(z)<5.72

class ModelBoundary extends Component {
  state = {failed:false}
  static getDerivedStateFromError() { return {failed:true} }
  render() {
    if (this.state.failed) return <div className="map-status" role="alert">The local 3D model could not load. You can return to the map or try again.
      <button onClick={this.props.retry}>Retry model</button>
    </div>
    return this.props.children
  }
}

function Model({url,interior,level,theme}) {
  const {scene} = useGLTF(url)
  const copy = useMemo(() => {
    const root = scene.clone(true)
    root.traverse(node => {
      if (!(node instanceof Mesh)) return
      node.castShadow = !['Parking','Landscaping'].includes(node.parent?.name) || node.material.name.startsWith('leaves')
      node.receiveShadow = true
      if (interior && (node.material.name === 'oak' || node.material.name === 'textile')) {
        node.material = node.material.clone()
        if (theme === 'stone') node.material.color.set(node.material.name === 'oak' ? '#736760' : '#605b70')
        else if (level % 2 === 0 && node.material.name === 'textile') node.material.color.set('#456879')
        node.userData.localMaterial = true
      }
    })
    return root
  },[scene,interior,level,theme])
  useEffect(() => () => copy.traverse(node => {if (node.userData.localMaterial) node.material.dispose()}),[copy])
  return <primitive object={copy} />
}

function Lighting({solar,interior}) {
  const daylight = solar.daylight
  const sun = new Vector3(...solar.direction).multiplyScalar(interior ? 31 : 90)
  const shadowSize = interior ? 15 : 60
  const sky = skyNight.clone().lerp(skyDay,daylight)
  const gold = new Color('#ffae68').lerp(new Color('#fff5e4'),Math.min(1,solar.strength*3))
  return <>
    <color attach="background" args={[sky]} />
    <hemisphereLight args={['#c9e0ff','#8d816c',.24+daylight*(interior ? .54 : 1.08)]} />
    <directionalLight castShadow color={gold} position={sun} intensity={solar.strength * (interior ? 3.4 : 3.1)}
      shadow-mapSize={[1024,1024]} shadow-camera-left={-shadowSize} shadow-camera-right={shadowSize}
      shadow-camera-top={shadowSize} shadow-camera-bottom={-shadowSize}
      shadow-camera-far={interior ? 62 : 190} shadow-normalBias={interior ? .028 : .065}
    />
    <Environment resolution={64} environmentIntensity={.22+daylight*.56}>
      <Lightformer intensity={2} color="#bfdaf7" position={[0,4,-3]} scale={[15,9,1]} />
      <Lightformer intensity={1.3} color="#f3dfb8" position={[-4,1,4]} scale={[6,5,1]} />
    </Environment>
    {interior && [[0,2.95,2.45],[-5,2.95,-2.5],[5,2.95,-2.5]].map(position =>
      <pointLight key={position[0]} position={position} color="#ffd4a2" intensity={16+(1-daylight)*52} distance={12} decay={2} />)}
  </>
}

function ExteriorCamera({command}) {
  const orbit = useRef(null)
  const narrow = useThree(state => state.size.width < 600)
  useEffect(() => {
    const control = orbit.current
    if (!control) return
    const initial = new Vector3(...(command.kind === 'rear' ? [65,38,-73] : resetView))
    control.object.position.copy(initial.multiplyScalar(narrow ? 1.29 : 1))
    control.target.set(0,5,0)
    control.update()
  },[narrow,command])
  return <OrbitControls ref={orbit} enableDamping minDistance={30} maxDistance={238} maxPolarAngle={Math.PI*.493} />
}

function routeBetween(from,destination) {
  const route = []
  if (Math.abs(from.x) > 2) route.push([from.x,-2.8],[0,-2.8])
  if (Math.abs(destination.x) > 2) route.push([0,-2.8],[destination.x,-2.8])
  route.push([destination.x,destination.z])
  return route
}

function Walker({mode,destination,move,look,level,onRoom}) {
  const {camera} = useThree()
  const state = useRef({x:0,z:4.6,yaw:0,pitch:0})
  const previousRoom = useRef('')
  const inProgress = useRef(false)
  const lastLevel = useRef(level)
  useEffect(() => {
    if (lastLevel.current === level) return
    lastLevel.current = level
    Object.assign(state.current,{x:0,z:4.6,yaw:0,pitch:0})
  },[level])
  useEffect(() => {
    if (!destination) return
    const player = state.current
    const timeline = gsap.timeline({onComplete:() => {inProgress.current = false}})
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
  },[destination,level,mode])

  useFrame((_,delta) => {
    const player = state.current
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

function Viewport({property,interior,solar,mode,level,destination,move,look,command,onRoom}) {
  const url = interior ? property.interiorModel : property.exterior
  useGLTF(url)
  return <Canvas shadows="percentage" dpr={[1,1.45]} frameloop={interior ? 'always' : 'demand'}
    camera={{position:interior ? [0,1.61,4.5] : resetView, fov:interior ? 67 : 38,near:.05,far:550}}
    fallback={<p className="map-status">WebGL is unavailable on this device.</p>}>
    <Lighting solar={solar} interior={interior} />
    <Model url={url} interior={interior} level={level} theme={property.theme} />
    {interior ? <>
      <mesh receiveShadow position={[0,-.13,7.8]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[29,13]} /><meshStandardMaterial color="#657366" /></mesh>
      <Walker mode={mode} destination={destination} move={move} look={look} level={level} onRoom={onRoom} />
    </> : <>
      <mesh receiveShadow position={[0,-1.14,0]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[330,330]} /><meshStandardMaterial color="#879a83" /></mesh>
      <ExteriorCamera command={command}/>
    </>}
  </Canvas>
}

function FloorLayout({level,active}) {
  const position = (x,z,w,d) => ({
    left:`${(x+8)/16*100}%`, top:`${(z+6)/12*100}%`,
    width:`${w/16*100}%`, height:`${d/12*100}%`
  })
  return <div className="concept-plan">
    <strong>Conceptual floor {level}</strong>
    <div className="concept-plan-drawing" aria-label="Illustrative floor layout with a central corridor, workplace on the left and meeting room on the right">
      {fixedWalls.slice(4).map(([x,z,w,d]) => <i key={`${x}:${z}`} className="plan-wall" style={position(x,z,w,d)} />)}
      {objects.map(([x,z,w,d]) => <i key={`${x}:${z}`} className="plan-object" style={position(x,z,w,d)} />)}
      {rooms.map(room => <span key={room.id} data-active={room.id===active} style={position(room.x,room.z,0,0)}>{room.label.replace(' room','')}</span>)}
    </div>
  </div>
}

export default function Experience3D({property,solar,interior}) {
  const [level,setLevel] = useState(1)
  const [mode,setMode] = useState('walk')
  const [destination,setDestination] = useState(null)
  const [room,setRoom] = useState('')
  const [plan,setPlan] = useState(false)
  const [reload,setReload] = useState(0)
  const [command,setCommand] = useState({kind:'front'})
  const stage = useRef(null)
  const move = useRef(new Set())
  const look = useRef({x:0,y:0})
  const drag = useRef(null)

  useEffect(() => {
    if (interior) stage.current?.focus({preventScroll:true})
  },[interior])

  useEffect(() => {
    if (!interior || mode !== 'walk') return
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
  },[interior,mode])

  function selectMode(next) {
    setDestination(null)
    setMode(next)
    if (next === 'walk') stage.current?.focus({preventScroll:true})
  }
  function changeLevel(next) {
    setDestination(null)
    setLevel(next)
  }
  const details = rooms.find(item => item.id === room)
  const directions = [
    ['forward','Move forward',ChevronUp],['left','Move left',ChevronLeft],
    ['back','Move backward',ChevronDown],['right','Move right',ChevronRight]
  ]

  return <div className="local-experience">
    <div ref={stage} className="local-stage" tabIndex={interior ? 0 : undefined} aria-label={interior ? 'Interactive conceptual office. Use the walkthrough controls to navigate.' : 'Interactive conceptual exterior'}
      onPointerDown={event => {
        if (!interior || mode !== 'walk') return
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
      <ModelBoundary key={reload} retry={() => {useGLTF.clear(interior ? property.interiorModel : property.exterior);setReload(n=>n+1)}}>
        <Suspense fallback={<div className="map-status" role="status">Loading 3D geometry…</div>}>
          <Viewport {...{property,interior,solar,mode,level,destination,move,look,command}} onRoom={setRoom} />
        </Suspense>
      </ModelBoundary>
    </div>
    {!interior ? <div className="local-actions overlay-panel">
      <button onClick={() => setCommand({kind:'front'})} aria-label="Reset exterior camera"><RotateCcw size={17}/> Reset view</button>
      <button onClick={() => setCommand({kind:'rear'})}><Compass size={17}/> Rear elevation</button>
    </div> : <>
      <div className="walk-panel overlay-panel">
        <div className="walk-heading"><div><strong>Interior walkthrough</strong><span className="walk-property">{property.name}</span></div><button aria-expanded={plan} onClick={() => setPlan(!plan)}>Layout</button></div>
        <div className="walk-modes"><button aria-pressed={mode==='guided'} onClick={() => selectMode('guided')}>Guided</button><button aria-pressed={mode==='walk'} onClick={() => selectMode('walk')}>First person</button></div>
        <label className="floor-picker">Floor<select value={level} onChange={event => changeLevel(Number(event.target.value))}>
          {Array.from({length:property.floorCount},(_,index) => <option key={index} value={index+1}>Floor {index+1}</option>)}
        </select></label>
        {plan && <FloorLayout level={level} active={room}/>}
        {mode === 'guided' ? <div className="destinations" aria-label="Guided destinations">{rooms.map(item =>
          <button key={item.id} aria-pressed={destination?.id===item.id} onClick={() => setDestination({...item})}>{item.label}</button>)}</div> :
          <p className="walk-instruction">WASD or movement buttons. Drag to look around.</p>}
      </div>
      {mode==='walk' && <div className="walk-arrows" aria-label="Movement controls">{directions.map(([direction,label,Icon]) =>
        <button key={direction} aria-label={label}
          onPointerDown={event => {event.currentTarget.setPointerCapture(event.pointerId);move.current.add(direction)}}
          onLostPointerCapture={() => move.current.delete(direction)}
          onKeyDown={event => {if (['Enter',' '].includes(event.key)) move.current.add(direction)}}
          onKeyUp={() => move.current.delete(direction)} onBlur={() => move.current.delete(direction)}
        ><Icon size={19}/></button>)}</div>}
      {details && <div className="room-detail overlay-panel" aria-live="polite"><strong>{details.label}</strong><span>{details.detail}</span></div>}
    </>}
  </div>
}
