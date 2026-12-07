import {Component,Suspense,useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {Canvas,useFrame,useThree} from '@react-three/fiber'
import {Environment,Lightformer,OrbitControls,useGLTF} from '@react-three/drei'
import {Color,MathUtils,Mesh,Plane,Vector3} from 'three'
import gsap from 'gsap'
import {ChevronDown,ChevronLeft,ChevronRight,ChevronUp,Compass,MapPin,RotateCcw} from 'lucide-react'
import {fixedWalls,objects,rooms as sampleRooms} from './layout'
import {resourceSquare} from './resourceSquare'
import ResourceSquareModel from './ResourceSquareModel'
import FloorPlan,{roomBounds} from './FloorPlan'
import BuildingFloors from './BuildingFloors'
import Atmosphere,{scenePalette} from './DaylightSky.jsx'
import {atmosphereFor} from './atmosphere'
import {applyOfficeFinish,officeFinish} from './officeFinishes'
import {reducedMotion} from '../geospatial/settings'

const obstacles = [...fixedWalls,...objects]
const resetView = [-66,38,72]
const sampleArrival = {x:0,z:0,yaw:0,pitch:0}
const keys = {w:'forward',arrowup:'forward',s:'back',arrowdown:'back',a:'left',arrowleft:'left',d:'right',arrowright:'right'}
const sampleCanWalk = (x,z) => !obstacles.some(([ox,oz,w,d]) => Math.abs(x-ox)<w/2+.27 && Math.abs(z-oz)<d/2+.27) && Math.abs(x)<7.72 && Math.abs(z)<5.72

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

function Model({url,interior,level,view,solar}) {
  const {scene} = useGLTF(url)
  const copy = useMemo(() => {
    const root = scene.clone(true)
    const accents = root.getObjectByName('Wall_Accents')
    if (view==='dollhouse' && accents) accents.visible=false
    root.traverse(node => {
      if (!(node instanceof Mesh)) return
      node.castShadow = !['Parking','Landscaping'].includes(node.parent?.name) || node.material.name.startsWith('leaves')
      node.receiveShadow = true
      const materialName = node.material.name
      const finish = interior ? officeFinish(materialName==='concrete' ? 'carpet' : materialName) : undefined
      if (!interior || view==='dollhouse' || finish) {
        node.material = node.material.clone()
        if(!interior) node.userData.baseColour=node.material.color.clone()
        if (finish) applyOfficeFinish(node.material,finish)
        node.userData.localMaterial = true
      }
      if (interior && view!=='walk' && ['ceiling','lamp'].includes(node.material.name)) node.visible=false
      if (interior && view==='dollhouse' && node.parent?.name==='Interior_Shell') node.material.clippingPlanes=[new Plane(new Vector3(0,-1,0),1.12)]
    })
    return root
  },[scene,interior,view])
  useEffect(() => () => copy.traverse(node => {if (node.userData.localMaterial) node.material.dispose()}),[copy])
  const invalidate = useThree(state=>state.invalidate)
  const {daylight,dusk}=atmosphereFor(solar)
  useEffect(()=>{
    copy.traverse(node=>{
      if (!(node instanceof Mesh) || !node.material.name.startsWith('glass') || interior) return
      node.material.emissive.set('#ffbb73')
      node.material.emissiveIntensity=(1-daylight)**2*.35+dusk*.2
    })
    invalidate()
  },[copy,interior,daylight,dusk,invalidate])
  useEffect(() => {
    if (interior) return
    const animation = gsap.timeline({defaults:{duration:reducedMotion()?0:.38},onUpdate:invalidate})
    for (const item of copy.getObjectByName('Building')?.children ?? []) {
      const floor = Number(item.name.replace('Floor_',''))
      item.traverse(mesh=>{
        if (!(mesh instanceof Mesh)) return
        const color=mesh.userData.baseColour.clone()
        if(level>0 && floor===level) color.lerp(new Color('#f7b86f'),.26)
        animation.to(mesh.material.color,{r:color.r,g:color.g,b:color.b},0)
      })
    }
    invalidate()
    return ()=>animation.kill()
  },[copy,interior,level,invalidate])
  return <primitive object={copy} />
}

function Lighting({solar,interior,layout,compact}) {
  const atmosphere=atmosphereFor(solar)
  const palette=scenePalette(atmosphere)
  const {daylight}=atmosphere
  const sunRef=useRef(null)
  const invalidate=useThree(state=>state.invalidate)
  const sun = new Vector3(...solar.direction).multiplyScalar(interior && !layout ? 31 : 90)
  const shadowSize = layout ? 43 : interior ? 15 : 60
  useLayoutEffect(()=>{
    const light=sunRef.current
    if(!light) return
    light.position.copy(sun)
    light.target.position.set(0,interior ? 5 : 0,0)
    light.target.updateMatrixWorld()
    light.updateMatrixWorld()
    light.shadow.camera.updateProjectionMatrix()
    light.shadow.needsUpdate=true
    invalidate()
  },[sun.x,sun.y,sun.z,interior,layout,invalidate])
  return <>
    <Atmosphere {...{solar,atmosphere,palette}}/>
    <hemisphereLight args={[interior ? '#f6f1e8' : palette.windowLight,'#868179',(interior ? .68 : .18)+daylight*(interior ? .47 : 1.08)]}/>
    <directionalLight ref={sunRef} castShadow color={palette.sunlight} position={sun} intensity={atmosphere.direct}
      shadow-mapSize={compact ? [1024,1024] : [2048,2048]} shadow-camera-left={-shadowSize} shadow-camera-right={shadowSize}
      shadow-camera-top={shadowSize} shadow-camera-bottom={-shadowSize}
      shadow-camera-far={interior && !layout ? 62 : 190} shadow-normalBias={interior ? .028 : .065}
    />
    <directionalLight color="#a4c5ff" position={new Vector3(...solar.moonDirection).multiplyScalar(40)} intensity={atmosphere.moonlight}/>
    <Environment resolution={64} environmentIntensity={(interior ? .34 : .16)+daylight*.52}>
      <Lightformer intensity={2} color="#bfdaf7" position={[0,4,-3]} scale={[15,9,1]} />
      <Lightformer intensity={1.3} color="#f3dfb8" position={[-4,1,4]} scale={[6,5,1]} />
    </Environment>
    {layout && [[-23,-10],[23,-10],[-23,10],[23,10],[0,0]].map(([x,z])=>
      <pointLight key={`${x}:${z}`} position={[x,2.85,z]} color="#eeece7" intensity={22+(1-daylight)*11} distance={20} decay={2}/>)}
    {interior && !layout && <>
      <pointLight position={[0,2.15,4.85]} color="#edf0ee" intensity={atmosphere.windowBounce*.68} distance={14} decay={2}/>
      {[[0,2.95,2.45],[-5,2.95,-2.5],[5,2.95,-2.5]].map(position =>
        <pointLight key={position[0]} position={position} color="#fff1df" intensity={atmosphere.furnitureLighting*.78} distance={10} decay={2} />)}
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
    if(level>0) start.setLength(start.length()*.72)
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

function Walker({destination,move,look,level,onArrive,playerState,layout}) {
  const {camera,invalidate} = useThree()
  const inProgress = useRef(false)
  const lastLevel = useRef(level)
  useEffect(() => {
    if (lastLevel.current === level) return
    lastLevel.current = level
    Object.assign(playerState.current,layout?.arrival ?? sampleArrival)
  },[level,playerState,layout])
  useEffect(() => {
    if (!destination) return
    const player = playerState.current
    const path = layout ? layout.route(player,destination) : routeBetween(player,destination)
    if (!path.length) {onArrive(); return}
    const timeline = gsap.timeline({onUpdate:()=>invalidate(),onComplete:() => {inProgress.current = false;onArrive()}})
    inProgress.current = true
    let x = player.x
    let z = player.z
    let yaw = player.yaw
    const turnTo = angle => {
      yaw += Math.atan2(Math.sin(angle-yaw),Math.cos(angle-yaw))
      return yaw
    }
    const animate = !reducedMotion()
    for (const [toX,toZ] of path) {
      const distance = Math.hypot(toX-x,toZ-z)
      if (distance < .05) continue
      const heading = Math.atan2(-(toX-x),-(toZ-z))
      timeline.to(player,{x:toX,z:toZ,duration:animate ? Math.min(layout ? 6 : 2,distance/3.4) : 0,ease:'power1.inOut'})
      timeline.to(player,{yaw:turnTo(heading),pitch:0,duration:animate ? .3 : 0},'<')
      x=toX
      z=toZ
    }
    timeline.to(player,{yaw:turnTo(destination.yaw),pitch:0,duration:animate ? .5 : 0})
    return () => {timeline.kill();inProgress.current = false}
  },[destination,level,onArrive,playerState,layout,invalidate])

  useFrame((_,delta) => {
    const player = playerState.current
    if (!inProgress.current) {
      const horizontal = (move.current.has('right') ? 1 : 0)-(move.current.has('left') ? 1 : 0)
      const vertical = (move.current.has('forward') ? 1 : 0)-(move.current.has('back') ? 1 : 0)
      const speed = Math.min(delta,.045)*3.05 / (Math.hypot(horizontal,vertical)||1)
      player.yaw -= look.current.x*.004
      player.pitch = MathUtils.clamp(player.pitch-look.current.y*.004,-1.13,1.13)
      look.current.x=0
      look.current.y=0
      const x = player.x+(horizontal*Math.cos(player.yaw)-vertical*Math.sin(player.yaw))*speed
      const z = player.z+(-horizontal*Math.sin(player.yaw)-vertical*Math.cos(player.yaw))*speed
      const allowed=layout?.canWalk ?? sampleCanWalk
      if (allowed(x,player.z)) player.x=x
      if (allowed(player.x,z)) player.z=z
    }
    camera.position.set(player.x,1.61,player.z)
    camera.rotation.set(player.pitch,player.yaw,0,'YXZ')
    if (move.current.size) invalidate()

  })
  return null
}

function OfficeAisle() {
  const material = useRef(null)
  useLayoutEffect(()=>{applyOfficeFinish(material.current,officeFinish('tile'))},[])
  return <mesh receiveShadow position={[0,.021,0]} rotation={[-Math.PI/2,0,0]}>
    <planeGeometry args={[3.55,11.7]}/><meshStandardMaterial ref={material}/>
  </mesh>
}

function Viewport({property,interior,solar,level,destination,move,look,command,onArrive,view,selected,playerState,entryPose,onReady,layout,rooms,roomTags,renderFrame}) {
  const url = interior ? property.interiorModel : property.exterior
  const overviewScale=layout ? 3.7 : 1
  const compact = matchMedia('(pointer:coarse)').matches
  return <Canvas key={view} onCreated={({gl,invalidate})=>{gl.localClippingEnabled=true;renderFrame.current=invalidate}} shadows="percentage" dpr={[1,compact ? 1.15 : 1.45]} frameloop={interior && view==='walk' && !compact ? 'always' : 'demand'}
    camera={{position:interior ? (view==='walk' ? [0,1.61,layout?.arrival.z ?? 0] : (view==='dollhouse' ? [12,15,16] : [0,21,8]).map(value=>value*overviewScale)) : resetView, fov:interior ? view==='walk' ? 56 : 67 : 38,near:.05,far:550}}
    fallback={<SceneMessage onReady={onReady}>WebGL is unavailable on this device.</SceneMessage>}>
    <FirstFrame onReady={onReady}/>
    <Lighting {...{solar,interior,layout,compact}} />
    {layout ? <ResourceSquareModel view={view}/> : <Model url={url} interior={interior} level={level} view={view} solar={solar}/>}
    {interior ? <>
      {!layout && <OfficeAisle/>}
      {view==='walk' && !layout && <mesh receiveShadow position={[0,-.13,7.8]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[29,13]} /><meshStandardMaterial color="#657366" /></mesh>}
      {view==='walk' ? <>
        <Walker destination={destination} move={move} look={look} level={level} onArrive={onArrive} playerState={playerState} layout={layout} />
        {selected && <RoomHighlight bounds={layout?.rooms.find(room=>room.id===selected)?.bounds ?? roomBounds[selected]}/>}
      </> : <>
        <OrbitControls makeDefault enableDamping minDistance={6} maxDistance={45*overviewScale} maxPolarAngle={Math.PI*.39}/>
        {view==='dollhouse' && <ProjectRoomTags rooms={rooms} tags={roomTags}/>}
        {selected && <RoomHighlight bounds={layout?.rooms.find(room=>room.id===selected)?.bounds ?? roomBounds[selected]}/>}
      </>}
    </> : <>
      <mesh receiveShadow position={[0,-1.14,0]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[330,330]} /><meshStandardMaterial color="#879a83" /></mesh>
      <ExteriorCamera command={command} level={level} entryPose={entryPose}/>
    </>}
  </Canvas>
}

function ProjectRoomTags({rooms,tags}) {
  const projected = useMemo(()=>new Vector3(),[])
  useFrame(({camera,size}) => {
    const elements = tags.current?.children
    if (!elements) return
    camera.updateMatrixWorld()
    rooms.forEach((room,index) => {
      const tag = elements[index]
      if (!tag) return
      projected.set(room.bounds?.[0] ?? room.x,1.8,room.bounds?.[1] ?? room.z).project(camera)
      const x = (projected.x+1)*size.width/2
      const y = (1-projected.y)*size.height/2
      tag.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`
      tag.style.visibility = projected.z>=-1 && projected.z<=1 ? 'visible' : 'hidden'
    })
  })
  return null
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

function RoomHighlight({bounds}) {
  if (!bounds) return null
  const [x,z,width,depth]=bounds
  return <mesh position={[x,.08,z]} rotation={[-Math.PI/2,0,0]}>
    <planeGeometry args={[width,depth]}/><meshBasicMaterial color="#e7c6a0" transparent opacity={.18} depthWrite={false}/>
  </mesh>
}

export default function Experience3D({property,solar,interior,level,onLevel,onEnter,entryPose,onReady,startWithFloor,initialView,interiorBack}) {
  const activeLevel = interior ? level || 1 : level
  const layout=interior && property.id==='three-resource-square' ? resourceSquare : null
  const rooms=layout?.rooms ?? sampleRooms
  const roomTags = useRef(null)
  const [view,setView] = useState(initialView ?? (startWithFloor && !layout ? 'plan' : 'walk'))
  const previousViews = useRef([])
  const [selected,setSelected] = useState('')
  const [destination,setDestination] = useState(null)
  const onArrive = useCallback(()=>setDestination(null),[])
  const [chosenRoom,setChosenRoom] = useState('')
  const [reload,setReload] = useState(0)
  const [command,setCommand] = useState({kind:'entry'})
  const stage = useRef(null)
  const renderFrame = useRef(null)
  const playerState = useRef({...(layout?.arrival ?? sampleArrival)})
  const move = useRef(new Set())
  const look = useRef({x:0,y:0})
  const drag = useRef(null)

  useEffect(() => {
    if (interior && view==='walk') stage.current?.focus({preventScroll:true})
  },[interior,view])

  useEffect(() => {
    if (!interior || view !== 'walk') return
    const pressed = move.current
    const keyDown = event => {
      const direction = keys[event.key.toLowerCase()]
      if (!direction || event.altKey || event.metaKey || event.ctrlKey || event.target.closest('input,select,textarea,button,[contenteditable]')) return
      event.preventDefault()
      setDestination(null)
      pressed.add(direction)
      renderFrame.current?.()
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
  },[interior,view])

  useEffect(()=>{
    if (!interior || view!=='plan') return
    const frame = requestAnimationFrame(onReady)
    return ()=>cancelAnimationFrame(frame)
  },[interior,view,onReady])

  useEffect(()=>{
    if (!interior || !interiorBack) return
    interiorBack.current = () => {
      const previous = previousViews.current.pop()
      if (!previous) return false
      setView(previous)
      setDestination(null)
      return true
    }
    return ()=>{interiorBack.current=null}
  },[interior,interiorBack])

  function changeView(next) {
    if (next===view) return
    previousViews.current.push(view)
    setDestination(null)
    setChosenRoom('')
    setView(next)
  }
  function visitRoom(item) {
    if (!item) return
    setChosenRoom(item.id)
    setSelected(item.id)
    setDestination({...item})
    stage.current?.focus({preventScroll:true})
  }
  function changeLevel(next) {
    setDestination(null)
    setSelected('')
    setChosenRoom('')
    Object.assign(playerState.current,layout?.arrival ?? sampleArrival)
    onLevel(next)
  }
  const details = view==='walk' ? null : rooms.find(item=>item.id===selected)
  const directions = [
    ['forward','Move forward',ChevronUp],['left','Move left',ChevronLeft],
    ['back','Move backward',ChevronDown],['right','Move right',ChevronRight]
  ]

  return <div className={`local-experience view-${interior ? view : 'exterior'}`}>
    {interior && view==='plan' ? <FloorPlan level={activeLevel} selected={selected} onSelect={setSelected} layout={layout}/> :
    <div ref={stage} className="local-stage" tabIndex={interior ? 0 : undefined} aria-label={interior ? 'Interactive conceptual office. Use the walkthrough controls to navigate.' : 'Interactive conceptual exterior'}
      onPointerDown={event => {
        if (!interior || view !== 'walk' || !event.isPrimary || event.button!==0) return
        setDestination(null)
        event.currentTarget.focus({preventScroll:true})
        drag.current={x:event.clientX,y:event.clientY}
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerMove={event => {
        if (!drag.current || !event.isPrimary) return
        look.current.x+=event.clientX-drag.current.x
        look.current.y+=event.clientY-drag.current.y
        renderFrame.current?.()
        drag.current={x:event.clientX,y:event.clientY}
      }}
      onLostPointerCapture={() => {drag.current=null}}
    >
      <ModelBoundary key={reload} onReady={onReady} retry={() => {useGLTF.clear(interior ? property.interiorModel : property.exterior);setReload(n=>n+1)}}>
        <Suspense fallback={<div className="map-status" role="status">Loading 3D geometry…</div>}>
          <Viewport {...{property,interior,solar,destination,move,look,command,view,selected,onArrive,playerState,entryPose,onReady,layout,rooms,roomTags,renderFrame}} level={activeLevel} />
        </Suspense>
      </ModelBoundary>
      {interior && view==='dollhouse' && <div ref={roomTags} className="dollhouse-room-tags" role="group" aria-label="Room pins">
        {rooms.map(item=><button key={item.id} className="dollhouse-room-tag" aria-pressed={item.id===selected} aria-label={`${item.label} room`} onClick={()=>setSelected(item.id)}><MapPin size={13} aria-hidden="true"/><span>{item.label}</span></button>)}
      </div>}
    </div>}
    {!interior && <BuildingFloors {...{property,level,onLevel,onEnter}}/>}
    {!interior ? <div className="local-actions overlay-panel">
      <button onClick={() => setCommand({kind:'front'})} aria-label="Reset exterior camera"><RotateCcw size={17}/> Reset view</button>
      <button onClick={() => setCommand({kind:'rear'})}><Compass size={17}/> Rear elevation</button>
    </div> : <>
      <div className="walk-panel overlay-panel">
        <div className="walk-heading"><div><strong>Floor explorer</strong><span className="walk-property">{property.name}</span></div></div>
        <div className="view-switch" aria-label="Floor viewing mode">{[['plan','2D plan'],['dollhouse','Dollhouse'],['walk','Walkthrough']].map(([key,label])=><button key={key} aria-pressed={view===key} onClick={()=>changeView(key)}>{label}</button>)}</div>
        <label className="floor-picker">Floor<select value={activeLevel} onChange={event => changeLevel(Number(event.target.value))}>
          {Array.from({length:property.floorCount},(_,index) => <option key={index} value={index+1}>Floor {index+1}</option>)}
        </select></label>
        {view==='walk' && <label className="room-picker">Room
          <select className="walk-destination" aria-label="Walkthrough destination"
            value={chosenRoom} onChange={event=>visitRoom(rooms.find(item=>item.id===event.target.value))}>
            <option value="" disabled>Choose a room</option>
            {rooms.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>}
        {view==='walk' && <p className="walk-instruction">Choose a room, use WASD or the arrow controls, and drag to look around.</p>}
      </div>
      {view==='walk' && <div className="walk-arrows" aria-label="Movement controls">{directions.map(([direction,label,Icon]) =>
        <button key={direction} aria-label={label}
          onPointerDown={event => {setDestination(null);event.currentTarget.setPointerCapture(event.pointerId);move.current.add(direction);renderFrame.current?.()}}
          onLostPointerCapture={() => move.current.delete(direction)}
          onKeyDown={event => {if (['Enter',' '].includes(event.key)) {setDestination(null);move.current.add(direction);renderFrame.current?.()}}}
          onKeyUp={() => move.current.delete(direction)} onBlur={() => move.current.delete(direction)}
        ><Icon size={15}/></button>)}</div>}
      {details && <div className="room-detail overlay-panel" aria-live="polite"><strong>{details.label}</strong><span>{details.detail}</span><button onClick={()=>{changeView('walk');visitRoom(details)}}>Enter room</button></div>}
    </>}
  </div>
}
