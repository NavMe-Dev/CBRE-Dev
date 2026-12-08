import {Component,Suspense,useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {Canvas,useFrame,useThree} from '@react-three/fiber'
import {Environment,Lightformer,OrbitControls,OrthographicCamera,useGLTF} from '@react-three/drei'
import {BufferAttribute,BufferGeometry,Color,MathUtils,Mesh,Plane,Vector3} from 'three'
import gsap from 'gsap'
import {ChevronDown,ChevronLeft,ChevronRight,ChevronUp,Compass,MapPin,RotateCcw} from 'lucide-react'
import {fixedWalls,objects,rooms as sampleRooms} from './layout'
import {resourceSquare} from './resourceSquare'
import {campLevels} from './campNorthEnd'
import {fortMillLevels} from './fortMill'
import ResourceSquareModel from './ResourceSquareModel'
import FloorPlan,{FloorViewToolbar,roomBounds} from './FloorPlan'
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

const sprayVertex = `
attribute vec4 dropSeed;
uniform float time;
uniform float pixelRatio;
varying float fade;
void main() {
  float age = fract(dropSeed.x + time / dropSeed.y);
  float family = dropSeed.z;
  float arc = 4.0 * age * (1.0 - age);
  float variation = fract(dropSeed.w * .347);
  float height = arc * mix(2.6, 4.6, variation);
  float spread = age * mix(.32, 1.12, variation);
  if (family > .46) {
    height = arc * mix(.78, 2.25, variation);
    spread = age * mix(.85, 2.5, variation);
  }
  if (family > .86) {
    height = arc * mix(.07, .34, variation);
    spread = .4 + age * mix(.42, 2.55, variation);
  }
  float angle = dropSeed.w + age * .24;
  vec3 drop = vec3(cos(angle) * spread, height, sin(angle) * spread);
  vec4 view = modelViewMatrix * vec4(drop, 1.0);
  gl_Position = projectionMatrix * view;
  gl_PointSize = clamp(pixelRatio * (66.0 + variation * 120.0) / -view.z, 1.0, 5.0);
  fade = (1.0 - smoothstep(.68, 1.0, age)) * (.18 + .52 * variation);
}
`

function Fountain({origin,water,solar}) {
  const invalidate = useThree(state=>state.invalidate)
  const pixelRatio = useThree(state=>state.viewport.dpr)
  const state = useMemo(()=>{
    const geometry = new BufferGeometry()
    const dropletCount = 3200
    const seeds = new Float32Array(dropletCount * 4)
    for (let index=0; index<dropletCount; index++) {
      const phase = (index * .61803399) % 1
      const width = (index * .75487766) % 1
      seeds.set([phase, .82 + width * .8, width, index * 4.44288294], index * 4)
    }
    geometry.setAttribute('dropSeed', new BufferAttribute(seeds, 4))
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(dropletCount * 3), 3))
    return {geometry,uniforms:{time:{value:0},pixelRatio:{value:1},brightness:{value:1}}}
  },[])
  useEffect(()=>()=>state.geometry.dispose(),[state])
  useLayoutEffect(()=>{
    if (!water) return
    water.onBeforeCompile = shader => {
      shader.uniforms.fountainTime=state.uniforms.time
      shader.uniforms.fountainOrigin={value:origin}
      shader.vertexShader='varying vec3 pondPosition;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\npondPosition = (modelMatrix * vec4(position,1.0)).xyz;')
      shader.fragmentShader=`uniform float fountainTime;
        uniform vec3 fountainOrigin;
        varying vec3 pondPosition;
        `+shader.fragmentShader.replace('#include <normal_fragment_maps>', `
          #include <normal_fragment_maps>
          vec2 wave = pondPosition.xz - fountainOrigin.xz;
          float distanceFromJet = length(wave);
          float ring = cos(distanceFromJet * 12.0 - fountainTime * 7.2) * exp(-distanceFromJet * .38);
          float wind = cos(wave.x * 6.3 + wave.y * 3.1 + fountainTime * 1.6) *
            sin(wave.y * 8.0 - wave.x * 2.2 - fountainTime * .9);
          vec2 radial = wave / max(distanceFromJet, .01);
          vec2 slope = vec2(wind * .064, wind * .031) + radial * ring * .17;
          normal = normalize(normal + mat3(viewMatrix) * vec3(slope.x,0.,slope.y));
        `)
    }
    water.needsUpdate=true
    invalidate()
  },[origin,state,water,invalidate])
  useFrame(({clock})=>{
    state.uniforms.time.value=clock.elapsedTime
    if (!reducedMotion()) invalidate()
  })
  state.uniforms.pixelRatio.value=pixelRatio
  state.uniforms.brightness.value=.24+.76*atmosphereFor(solar).daylight
  return <points position={origin} geometry={state.geometry} frustumCulled={false}>
    <shaderMaterial uniforms={state.uniforms} vertexShader={sprayVertex} depthWrite={false} transparent
      fragmentShader={`
        varying float fade;
        uniform float brightness;
        void main() {
          float alpha = 1.0 - smoothstep(.08,.5,length(gl_PointCoord - .5));
          gl_FragColor = vec4(vec3(.9,.96,1.) * brightness,fade * alpha);
        }
      `}/>
  </points>
}

function Model({url,interior,level,view,solar,onFloorClick}) {
  const {scene} = useGLTF(url)
  const copy = useMemo(() => {
    const root = scene.clone(true)
    const accents = root.getObjectByName('Wall_Accents')
    if (view==='dollhouse' && accents) accents.visible=false
    if(view==='dollhouse') {
      const structure=root.getObjectByName('Roof_Structure')
      if(structure) structure.visible=false
      const mezzanine=root.getObjectByName('Mezzanine')
      if(mezzanine) mezzanine.visible=level===2
    }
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
  },[scene,interior,view,level])
  useEffect(() => () => copy.traverse(node => {if (node.userData.localMaterial) node.material.dispose()}),[copy])
  const invalidate = useThree(state=>state.invalidate)
  const {daylight,dusk}=atmosphereFor(solar)
  useEffect(()=>{
    copy.traverse(node=>{
      if (!(node instanceof Mesh) || !node.material.name.startsWith('glass') || interior) return
      const referenceGlass = ['glassBlue','glassSky','glassGarden'].includes(node.material.name)
      const blueFill = referenceGlass ? .38 * daylight : 0
      const eveningGlow = (1-daylight)**2*.22+dusk*.14
      node.material.emissive.set('#ffbb73')
      if (blueFill > 0) node.material.emissive.lerp(node.userData.baseColour, blueFill / (blueFill + eveningGlow))
      node.material.emissiveIntensity=blueFill+eveningGlow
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
  const fountain = !interior && copy.getObjectByName('Fountain_Spray')
  const origin = useMemo(()=>fountain ? fountain.getWorldPosition(new Vector3()) : null,[fountain])
  if (fountain) fountain.visible=false
  return <>
    <primitive object={copy} onClick={!interior && level>0 && onFloorClick ? event=>{
      if (event.delta>4 || !copy.getObjectByName(`Floor_${level}`)?.getObjectById(event.object.id)) return
      event.stopPropagation()
      onFloorClick(level)
    } : undefined}/>
    {origin && <Fountain {...{origin,solar}} water={copy.getObjectByName('pond')?.material}/>}
  </>
}

function Lighting({solar,interior,layout,compact,view}) {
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
    {interior && view==='dollhouse' ? <color attach="background" args={['#e4dccd']}/> : <Atmosphere {...{solar,atmosphere,palette}}/>}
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

function ExteriorCamera({command,level,entryPose,floorRise,wide}) {
  const orbit = useRef(null)
  const narrow = useThree(state => state.size.width < 600)
  const aspect = useThree(state => state.size.width / Math.max(state.size.height, 1))
  const invalidate = useThree(state=>state.invalidate)
  const running = useRef(null)
  const entered = useRef(false)

  useLayoutEffect(()=>{
    const control=orbit.current
    if(!control) return
    const camera=control.object
    const scale=narrow ? 1.29 : 1
    const garden=command.kind==='garden'
    const start=new Vector3(...(wide ? (command.kind==='rear' ? [112,70,-219] : [-125,66,225]) : garden ? [9,26,-145] : command.kind==='rear' ? [65,38,-91] : resetView)).multiplyScalar(scale)
    if (garden && aspect < 1.22) start.multiplyScalar(Math.min(1.35, 1.22 / aspect))
    const targetHeight=level ? (level-.5)*floorRise : 5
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
    if (garden && !entered.current) {
      entered.current=true
      camera.position.copy(start)
      control.target.set(0,targetHeight,-24)
      control.update()
    }
    if(level>0) start.setLength(start.length()*.72)
    const timeline=gsap.timeline({
      defaults:{duration:reducedMotion()?0:command.kind==='entry' ? 1.25 : .72,ease:'power2.inOut'},
      onUpdate:()=>{camera.updateProjectionMatrix();control.update();invalidate()}
    })
    running.current=timeline
    timeline.to(control.target,{y:targetHeight,z:garden ? -24 : 0},0)
      .to(camera.position,{x:start.x,y:start.y+(targetHeight-5),z:start.z},0)
      .to(camera,{fov:38},0)
    return ()=>{timeline.kill();running.current=null}
  },[narrow,aspect,command,level,entryPose,floorRise,wide,invalidate])
  return <OrbitControls ref={orbit} enableDamping minDistance={30} maxDistance={wide ? 480 : 238} maxPolarAngle={Math.PI*.493}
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
    camera.position.set(player.x,1.61+(layout?.elevation ?? 0),player.z)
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

const dollhousePosition = [9, 56, 42]

function DollhouseCamera({layout,action}) {
  const camera=useRef(null)
  const orbit=useRef(null)
  const size=useThree(state=>state.size)
  const invalidate=useThree(state=>state.invalidate)
  const span=layout ? [layout.width+11, layout.depth+10] : [21,17]
  const fit=Math.min(size.width/span[0],size.height/span[1])
  const [centerX,centerZ]=layout?.center ?? [0,0]
  const elevation=layout?.elevation ?? 0

  useLayoutEffect(()=>{
    const view=camera.current
    const controls=orbit.current
    if (!view || !controls) return
    if (!action?.zoom) {
      view.position.set(dollhousePosition[0]+centerX,dollhousePosition[1]+elevation,dollhousePosition[2]+centerZ)
      controls.target.set(centerX,elevation,centerZ)
      view.zoom=fit
    } else {
      view.zoom=MathUtils.clamp(view.zoom * (action.zoom>0 ? 1.27 : 1/1.27), fit*.72, fit*4)
    }
    view.updateProjectionMatrix()
    controls.update()
    invalidate()
  },[action,fit,centerX,centerZ,elevation,invalidate])

  return <>
    <OrthographicCamera makeDefault ref={camera} position={dollhousePosition} near={.05} far={350}/>
    <OrbitControls makeDefault ref={orbit} enableDamping minZoom={fit*.72} maxZoom={fit*4} maxPolarAngle={Math.PI*.42}/>
  </>
}

function Viewport({property,interior,solar,level,destination,move,look,command,onArrive,view,selected,playerState,entryPose,onReady,layout,rooms,roomTags,renderFrame,dollhouseAction,onFloorClick}) {
  const url = interior ? (property.interiorModels?.[level] ?? property.interiorModel) : property.exterior
  const compact = matchMedia('(pointer:coarse)').matches
  return <Canvas key={view} onCreated={({gl,invalidate})=>{gl.localClippingEnabled=true;renderFrame.current=invalidate}} shadows="percentage" dpr={[1,compact ? 1.15 : 1.45]} frameloop={interior && view==='walk' && !compact ? 'always' : 'demand'}
    camera={{position:interior ? (view==='walk' ? [layout?.arrival.x ?? 0,1.61+(layout?.elevation ?? 0),layout?.arrival.z ?? 0] : dollhousePosition) : resetView, fov:interior ? view==='walk' ? 56 : 67 : 38,near:.05,far:550}}
    fallback={<SceneMessage onReady={onReady}>WebGL is unavailable on this device.</SceneMessage>}>
    <FirstFrame onReady={onReady}/>
    <Lighting {...{solar,interior,layout,compact,view}} />
    {layout===resourceSquare ? <ResourceSquareModel view={view}/> : <Model url={url} interior={interior} level={level} view={view} solar={solar} onFloorClick={onFloorClick}/>}
    {interior ? <>
      {!layout && <OfficeAisle/>}
      {view==='walk' && !layout && <mesh receiveShadow position={[0,-.13,7.8]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[29,13]} /><meshStandardMaterial color="#657366" /></mesh>}
      {view==='walk' ? <>
        <Walker destination={destination} move={move} look={look} level={level} onArrive={onArrive} playerState={playerState} layout={layout} />
        {selected && <RoomHighlight elevation={layout?.elevation} bounds={layout?.rooms.find(room=>room.id===selected)?.bounds ?? roomBounds[selected]}/>}
      </> : <>
        <DollhouseCamera {...{layout}} action={dollhouseAction}/>
        {view==='dollhouse' && <ProjectRoomTags rooms={rooms} tags={roomTags} elevation={layout?.elevation}/>}
        {selected && <RoomHighlight elevation={layout?.elevation} bounds={layout?.rooms.find(room=>room.id===selected)?.bounds ?? roomBounds[selected]}/>}
      </>}
    </> : <>
      <mesh receiveShadow position={[0,-1.14,0]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[330,330]} /><meshStandardMaterial color="#879a83" /></mesh>
      <ExteriorCamera command={command} level={level} entryPose={entryPose} floorRise={property.floorRise ?? 3.66} wide={Boolean(property.cameraRange)}/>
    </>}
  </Canvas>
}

function ProjectRoomTags({rooms,tags,elevation=0}) {
  const projected = useMemo(()=>new Vector3(),[])
  useFrame(({camera,size}) => {
    const elements = tags.current?.children
    if (!elements) return
    camera.updateMatrixWorld()
    rooms.forEach((room,index) => {
      const tag = elements[index]
      if (!tag) return
      projected.set(room.bounds?.[0] ?? room.x,1.8+elevation,room.bounds?.[1] ?? room.z).project(camera)
      const x = (projected.x+1)*size.width/2
      const y = (1-projected.y)*size.height/2
      tag.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`
      tag.style.visibility = Math.abs(projected.z)<=1 && x>=20 && x<=size.width-20 && y>=20 && y<=size.height-20 ? 'visible' : 'hidden'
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

function RoomHighlight({bounds,elevation=0}) {
  if (!bounds) return null
  const [x,z,width,depth]=bounds
  return <mesh position={[x,.08+elevation,z]} rotation={[-Math.PI/2,0,0]}>
    <planeGeometry args={[width,depth]}/><meshBasicMaterial color="#e7c6a0" transparent opacity={.18} depthWrite={false}/>
  </mesh>
}

export default function Experience3D({property,solar,interior,level,onLevel,onFloorClick,onEnter,entryPose,onReady,startWithFloor,initialView,interiorBack}) {
  const activeLevel = interior ? level || 1 : level
  const layout=interior ? {
    'camp-north-end':campLevels[activeLevel],
    'fort-mill-on-campus':fortMillLevels[activeLevel],
    'three-resource-square':resourceSquare
  }[property.id] : null
  const rooms=layout?.rooms ?? sampleRooms
  const roomTags = useRef(null)
  const [view,setView] = useState(initialView ?? (startWithFloor && !layout ? 'plan' : 'walk'))
  const previousViews = useRef([])
  const [selected,setSelected] = useState('')
  const [destination,setDestination] = useState(null)
  const onArrive = useCallback(()=>setDestination(null),[])
  const [dollhouseAction,setDollhouseAction] = useState(null)
  const [reload,setReload] = useState(0)
  const exteriorHome = property.id==='three-resource-square' ? 'garden' : 'entry'
  const [command,setCommand] = useState({kind:exteriorHome})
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
    if (next==='dollhouse') setDollhouseAction(null)
    setView(next)
  }
  function visitRoom(item) {
    if (!item) return
    setSelected(item.id)
    setDestination({...item})
    stage.current?.focus({preventScroll:true})
  }
  function changeLevel(next) {
    setDestination(null)
    setSelected('')
    Object.assign(playerState.current,layout?.arrival ?? sampleArrival)
    onLevel(next)
  }
  const details = view==='walk' ? null : rooms.find(item=>item.id===selected)
  const directions = [
    ['forward','Move forward',ChevronUp],['left','Move left',ChevronLeft],
    ['back','Move backward',ChevronDown],['right','Move right',ChevronRight]
  ]

  return <div className={`local-experience view-${interior ? view : 'exterior'}${interior && property.id==='camp-north-end' ? ' camp-suite' : ''}`}>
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
      <ModelBoundary key={reload} onReady={onReady} retry={() => {useGLTF.clear(interior ? (property.interiorModels?.[activeLevel] ?? property.interiorModel) : property.exterior);setReload(n=>n+1)}}>
        <Suspense fallback={<div className="map-status" role="status">Loading 3D geometry…</div>}>
          <Viewport {...{property,interior,solar,destination,move,look,command,view,selected,onArrive,playerState,entryPose,onReady,layout,rooms,roomTags,renderFrame,dollhouseAction,onFloorClick}} level={activeLevel} />
        </Suspense>
      </ModelBoundary>
      {interior && view==='dollhouse' && <div ref={roomTags} className="dollhouse-room-tags" role="group" aria-label="Room pins">
        {rooms.map(item=><button key={item.id} className="dollhouse-room-tag" aria-pressed={item.id===selected} aria-label={`${item.label} room`} onClick={()=>setSelected(item.id)}><MapPin size={13} aria-hidden="true"/><span>{item.label}</span></button>)}
      </div>}
    </div>}
    {interior && view==='dollhouse' && <FloorViewToolbar name="dollhouse"
      onZoom={zoom=>setDollhouseAction({zoom})} onReset={()=>setDollhouseAction({zoom:0})}/>}
    {!interior && <BuildingFloors {...{property,level,onLevel,onEnter}}/>}
    {!interior ? <div className="local-actions overlay-panel">
      <button onClick={() => setCommand({kind:exteriorHome})} aria-label="Reset exterior camera"><RotateCcw size={17}/> Reset view</button>
      <button onClick={() => setCommand({kind:exteriorHome==='garden' ? 'front' : 'rear'})}>
        <Compass size={17}/> {exteriorHome==='garden' ? 'Front elevation' : 'Rear elevation'}
      </button>
    </div> : <>
      <div className="walk-panel overlay-panel">
        <div className="walk-heading"><div><strong>Floor explorer</strong><span className="walk-property">{property.interiorLabel ?? property.name}</span></div></div>
        <div className="view-switch" role="group" aria-label="Floor viewing mode">{[['plan','2D plan'],['dollhouse','Dollhouse'],['walk','Walkthrough']].map(([key,label])=><button key={key} aria-pressed={view===key} onClick={()=>changeView(key)}>{label}</button>)}</div>
        <label className="floor-picker">Floor<select value={activeLevel} onChange={event => changeLevel(Number(event.target.value))}>
          {Array.from({length:property.floorCount},(_,index) => <option key={index} value={index+1}>{property.floorLabels?.[index+1] ?? `Floor ${index+1}`}</option>)}
        </select></label>
        <label className="room-picker">Room
          <select className="walk-destination" aria-label={view==='walk' ? 'Walkthrough destination' : 'Select a room'}
            value={selected} onChange={event=>{
              if (view==='walk') visitRoom(rooms.find(item=>item.id===event.target.value))
              else setSelected(event.target.value)
            }}>
            <option value="" disabled>Choose a room</option>
            {rooms.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        {view==='walk' && <p className="walk-instruction">Choose a room, or move with WASD or the arrow keys. Drag to look around.</p>}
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
