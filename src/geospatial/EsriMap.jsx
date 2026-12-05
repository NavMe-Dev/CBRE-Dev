import {useEffect,useRef} from 'react'
import {
  ArcGisMapServerImageryProvider, Axis, createGooglePhotorealistic3DTileset, Cartographic, CreditDisplay, Viewer, Cartesian2, Cartesian3, Rectangle, Matrix4, HeightReference, DistanceDisplayCondition,
  HeadingPitchRange, HeadingPitchRoll, BoundingSphere, Color, Math as CesiumMath, LabelStyle,
  VerticalOrigin, CustomShader, UniformType, ScreenSpaceEventHandler, ScreenSpaceEventType, Model, Transforms, JulianDate
} from 'cesium'
import 'cesium/Build/Cesium/Widgets/widgets.css'
import {googleKey,reducedMotion} from './settings'
import {createNightSky} from './nightSky'
import {atmosphereFor} from '../three/atmosphere'

const accent = Color.fromCssColorString('#d9efb6')
const activePinLabel = Color.fromCssColorString('#126955')
const ink = Color.fromCssColorString('#081e18')
const service = 'https://services.arcgisonline.com/ArcGIS/rest/services'
const gltfToModel = Matrix4.multiplyTransformation(Axis.Y_UP_TO_Z_UP,Axis.Z_UP_TO_X_UP,new Matrix4())

function applyModelLighting(shader,atmosphere) {
  shader.setUniform('u_exposure',.58+.42*atmosphere.daylight)
  shader.setUniform('u_warmth',atmosphere.dawn+atmosphere.dusk)
}

function createPropertyPin() {
  const canvas = document.createElement('canvas')
  canvas.width = 56
  canvas.height = 76
  const ctx = canvas.getContext('2d')
  ctx.scale(2,2)
  const outline = new Path2D()
  outline.moveTo(14,37)
  outline.bezierCurveTo(11,28,1.5,22,1.5,14)
  outline.bezierCurveTo(1.5,7,7,1.5,14,1.5)
  outline.bezierCurveTo(21,1.5,26.5,7,26.5,14)
  outline.bezierCurveTo(26.5,22,17,28,14,37)
  outline.closePath()
  ctx.fillStyle = '#ea4335'
  ctx.fill(outline)
  ctx.strokeStyle = '#c72b1f'
  ctx.stroke(outline)
  ctx.beginPath()
  ctx.arc(14,14,5,0,2*Math.PI)
  ctx.fillStyle = '#b8170d'
  ctx.fill()
  return canvas
}

function floorShader(origin,up) {
  return new CustomShader({
    uniforms:{
      u_exposure:{type:UniformType.FLOAT,value:1},
      u_warmth:{type:UniformType.FLOAT,value:0},
      u_origin:{type:UniformType.VEC3,value:origin},
      u_up:{type:UniformType.VEC3,value:up},
      u_floorBand:{type:UniformType.VEC2,value:new Cartesian2(-1000,-999)}
    },
    fragmentShaderText:`
      void fragmentMain(FragmentInput fsInput,inout czm_modelMaterial material) {
        float h=dot(fsInput.attributes.positionWC-u_origin,u_up);
        float selected=smoothstep(u_floorBand.x,u_floorBand.x+.32,h)*
          (1.0-smoothstep(u_floorBand.y-.32,u_floorBand.y,h));
        float masonry=smoothstep(.17,.48,material.diffuse.r)*
          smoothstep(.015,.12,material.diffuse.r-material.diffuse.b);
        material.diffuse=mix(material.diffuse,vec3(.52,.48,.42),masonry*.24);
        material.diffuse*=u_exposure*mix(vec3(1.0),vec3(1.15,0.96,0.8),u_warmth);
        material.diffuse=mix(material.diffuse,vec3(.92,.57,.27),selected*.30);
        material.emissive+=vec3(.23,.105,.035)*selected*.62;
      }
    `
  })
}

export default function EsriMap({properties,property,solar,onSelect,onFacility,onFacilityHover,onStatus,onImageryStatus,onModelError,onModelReady,onOrbitChange,controller,facilities,radius,facility,hoveredFacility,selected,basemap,showNearby,level}) {
  const photorealistic = basemap==='photorealistic'
  const host = useRef(null)
  const credits = useRef(null)
  const shootingStars = useRef(null)
  const state = useRef(null)
  const callbacks = useRef(null)
  callbacks.current = {onSelect,onFacility,onFacilityHover,onStatus,onImageryStatus,onModelError,onModelReady,onOrbitChange,property,selected,basemap,level,showNearby,solar,facilities}

  useEffect(() => {
    let viewer
    let alive = true
    let flight = 0
    const models = new Map()
    const heights = new Map()
    const floorShaders = new Map()
    let orbitTarget = null
    let orbitFrame
    const imagery = new Map()
    let imageryRequest=0
    let googleActive = false
    let imageryTimer
    const labels = new Map()
    const pinImage = createPropertyPin()
    const canvas = host.current

    try {
      window.CESIUM_BASE_URL = '/cesium/'
      // Esri and optional Google layers use direct provider endpoints.
      CreditDisplay.cesiumCredit = undefined
      viewer = new Viewer(canvas, {
        creditContainer:credits.current, creditViewport:canvas,
        skyBox:createNightSky(),
        baseLayer:false, geocoder:false, timeline:false, animation:false, baseLayerPicker:false,
        navigationHelpButton:false, sceneModePicker:false, fullscreenButton:false, homeButton:false,
        selectionIndicator:false, infoBox:false, scene3DOnly:true, requestRenderMode:true, maximumRenderTimeChange:Infinity
      })
      viewer.scene.backgroundColor = ink
      viewer.scene.globe.baseColor = Color.fromCssColorString('#e3eae2')
      viewer.scene.fog.enabled = false
      viewer.resolutionScale = matchMedia('(pointer:coarse)').matches ? .8 : 1
      viewer.scene.screenSpaceCameraController.minimumZoomDistance = 45

    } catch {
      if (viewer && !viewer.isDestroyed()) viewer.destroy()
      callbacks.current.onStatus('unavailable')
      return
    }

    function stopAutoOrbit() {
      cancelAnimationFrame(orbitFrame)
      orbitFrame = undefined
    }

    function beginAutoOrbit() {
      if (reducedMotion()) return
      const start = performance.now()
      let previousAngle = 0
      function rotate(now) {
        const progress = Math.min(1,(now-start)/24000)
        const angle = CesiumMath.TWO_PI*progress*progress*(3-2*progress)
        viewer.camera.rotate(Cartesian3.UNIT_Z,angle-previousAngle)
        previousAngle = angle
        viewer.scene.requestRender()
        orbitFrame = progress<1 ? requestAnimationFrame(rotate) : undefined
      }
      orbitFrame = requestAnimationFrame(rotate)
    }
    canvas.addEventListener('pointerdown',stopAutoOrbit)
    canvas.addEventListener('wheel',stopAutoOrbit,{passive:true})

    function unlockOrbit() {
      stopAutoOrbit()
      if (!orbitTarget) return
      orbitTarget = null
      viewer.camera.lookAtTransform(Matrix4.IDENTITY)
      delete canvas.dataset.orbiting
      callbacks.current.onOrbitChange?.(false)
      highlight(null)
    }

    function flyTo(item,context=false,onSettled,{heading=0,point,pitch,range,orbit=false}={}) {
      if (!alive) return
      const count = ++flight
      viewer.camera.cancelFlight()
      unlockOrbit()
      const height = heights.get(item.id) ?? (googleActive ? 205 : 0)
      const target = Cartesian3.fromDegrees(item.lng,item.lat,height+8)
      const model = models.get(item.id)
      if (point && model) {
        const localPoint = Matrix4.multiplyByPoint(gltfToModel,Cartesian3.fromArray(point),new Cartesian3())
        Matrix4.multiplyByPoint(model.modelMatrix,localPoint,target)
      }
      const closeup = Boolean(point && model)
      const offset = new HeadingPitchRange(
        CesiumMath.toRadians((item.cameraHeading ?? 250)+heading),
        CesiumMath.toRadians(pitch ?? (context ? -28 : -22)),
        range ?? (closeup ? 95 : context ? (canvas.clientWidth<560 ? 335 : 275) : (canvas.clientWidth<560 ? 240 : 195))
      )
      viewer.camera.flyToBoundingSphere(new BoundingSphere(target,closeup ? 8 : 43), {
        offset,
        duration:reducedMotion() ? 0 : 1.5,
        cancel:() => {if (alive && count===flight) onSettled?.()},
        complete:() => {
          if(!alive || count!==flight) return
          viewer.camera.lookAt(target,offset)
          orbitTarget = target
          canvas.dataset.orbiting = 'true'
          callbacks.current.onOrbitChange?.(true)
          highlight(item.id)
          if (orbit) beginAutoOrbit()
        }
      })
      viewer.scene.requestRender()
    }

    function updateFloor() {
      const {selected,level}=callbacks.current
      for(const [id,{shader,rise}] of floorShaders) {
        shader.setUniform('u_floorBand',id===selected && level>0
          ? new Cartesian2((level-1)*rise,level*rise)
          : new Cartesian2(-1000,-999))
      }
      viewer.scene.requestRender()
    }

    function modelView(item) {
      if (!orbitTarget || callbacks.current.selected!==item.id) return null
      const position = viewer.camera.position
      const heading = CesiumMath.toRadians(item.heading ?? 0)
      const [depth,length] = item.overlayScale ?? [1,1]
      return {
        position:[
          (position.x*Math.sin(heading)+position.y*Math.cos(heading))/length,
          position.z,
          (position.x*Math.cos(heading)-position.y*Math.sin(heading))/depth
        ],
        fov:CesiumMath.toDegrees(viewer.camera.frustum.fovy ?? CesiumMath.toRadians(38))
      }
    }

    function rotateBuilding(degrees) {
      if (!orbitTarget) return
      viewer.camera.rotate(Cartesian3.UNIT_Z,CesiumMath.toRadians(degrees))
      viewer.scene.requestRender()
    }

    function highlight(id) {
      for (const [key,label] of labels) {
        const visible = !orbitTarget || key===callbacks.current.selected || key===id
        label.label.show = visible
        label.billboard.show = visible
      }
      canvas.style.cursor = id ? 'pointer' : ''
      viewer.scene.requestRender()
    }

    function identify(position) {
      const id = viewer.scene.pick(position)?.id
      return typeof id === 'string' ? id : id?.id
    }

    const handler = new ScreenSpaceEventHandler(viewer.scene.canvas)
    handler.setInputAction(({endPosition}) => {
      const id = identify(endPosition)
      highlight(id)
      if (callbacks.current.showNearby) callbacks.current.onFacilityHover(id?.startsWith('poi:') ? id.slice(4) : '')
    },ScreenSpaceEventType.MOUSE_MOVE)
    handler.setInputAction(({position}) => {
      const id = identify(position)
      if (id?.startsWith('poi:')) {callbacks.current.onFacility(id.slice(4));return}
      const picked = properties.find(item => item.id === id)
      if (!picked) return
      callbacks.current.onSelect?.(picked.id)
    },ScreenSpaceEventType.LEFT_CLICK)

    function regional() {
      ++flight
      unlockOrbit()
      const points=properties.map(item=>[item.lng,item.lat])
      const xs=points.map(point=>point[0]), ys=points.map(point=>point[1])
      viewer.camera.cancelFlight()
      viewer.camera.flyTo({
        destination:Rectangle.fromDegrees(Math.min(...xs)-.33,Math.min(...ys)-.29,Math.max(...xs)+.33,Math.max(...ys)+.29),
        duration:reducedMotion()?0:1.15
      })
      viewer.scene.requestRender()
    }

    function nearby(item,radius) {
      ++flight
      unlockOrbit()
      const vertical=radius/110
      const horizontal=vertical/Math.cos(CesiumMath.toRadians(item.lat))
      viewer.camera.cancelFlight()
      viewer.camera.flyTo({
        destination:Rectangle.fromDegrees(item.lng-horizontal*1.15,item.lat-vertical*1.15,item.lng+horizontal*1.15,item.lat+vertical*1.15),
        duration:reducedMotion()?0:1.05
      })
      viewer.scene.requestRender()
    }

    function neighbourhoodView(item,radius) {
      if (callbacks.current.selected===item.id && item.overlay) {
        const nearest = callbacks.current.facilities[0]
        const heading = nearest ? CesiumMath.toDegrees(Math.atan2(
          (nearest.lng-item.lng)*Math.cos(CesiumMath.toRadians(item.lat)),nearest.lat-item.lat
        ))-(item.cameraHeading ?? 250) : 0
        flyTo(item,false,undefined,{heading,pitch:-38,range:Math.max(450,radius*360)})
      } else {
        nearby(item,radius)
      }
    }

    const active = {
      viewer, pinImage, flyTo, highlight, models, floorShaders, regional, nearby, neighbourhoodView, loadImagery, rotateBuilding, unlockOrbit, modelView, updateFloor,
      stop:() => {flight++;viewer.camera.cancelFlight()},
      zoom:step => {
        stopAutoOrbit()
        const range=orbitTarget ? Cartesian3.magnitude(viewer.camera.position) : viewer.camera.positionCartographic.height
        const amount=orbitTarget ? range-Math.max(55,Math.min(callbacks.current.showNearby ? 24000 : 750,range*(1-step))) : range*step
        viewer.camera.zoomIn(amount)
        viewer.scene.requestRender()
      }
    }
    state.current = active
    controller.current = active
    regional()

    async function loadImagery(kind) {
      if (photorealistic && googleActive) return
      const layerKind=kind==='street'?'street':'satellite'
      const request=++imageryRequest
      try {
        if (!imagery.has(layerKind)) {
          const name=layerKind==='street'?'World_Topo_Map':'World_Imagery'
          const task=ArcGisMapServerImageryProvider.fromUrl(`${service}/${name}/MapServer`,{enablePickFeatures:false})
          imagery.set(layerKind,task)
          task.catch(()=>imagery.delete(layerKind))
        }
        const provider=await imagery.get(layerKind)
        if(!alive || request!==imageryRequest)return
        if(active.imageryLayer?.imageryProvider===provider)return
        const next=viewer.imageryLayers.addImageryProvider(provider)
        if(active.imageryLayer)viewer.imageryLayers.remove(active.imageryLayer)
        active.imageryLayer=next
        active.layerKind=layerKind
        if(layerKind==='satellite') next.brightness=active.exposure ?? 1
        callbacks.current.onImageryStatus('ready')
        viewer.scene.requestRender()
      } catch {
        if(alive && request===imageryRequest) callbacks.current.onImageryStatus('unavailable')
      }
    }

    async function loadModel(item) {
      let ground = .15
      if(googleActive) {
        const probe=Cartographic.fromDegrees(item.lng+.00032,item.lat-.00024)
        try {
          const [sample]=await viewer.scene.sampleHeightMostDetailed([probe])
          if(Number.isFinite(sample?.height)) ground=sample.height
          else ground=205
        } catch {ground=205}
        if(!alive)return
        const label=labels.get(item.id)
        if(label) label.position=Cartesian3.fromDegrees(item.lng,item.lat,ground+23)
      }
      heights.set(item.id,ground)
      const center = Cartesian3.fromDegrees(item.lng,item.lat,ground)
      const heading = new HeadingPitchRoll(CesiumMath.toRadians(item.heading ?? 0),0,0)
      const transform = Transforms.headingPitchRollToFixedFrame(center,heading)
      const [depth,length] = item.overlayScale ?? [1,1]
      Matrix4.multiplyByScale(transform,new Cartesian3(depth,length,1),transform)
      const model = await Model.fromGltfAsync({
        url:item.overlay,id:item.id,modelMatrix:transform,
        incrementallyLoadTextures:true
      })
      if (!alive) {model.destroy();return}
      const up=Cartesian3.fromRadians(
        CesiumMath.toRadians(item.lng),CesiumMath.toRadians(item.lat),0,viewer.scene.globe.ellipsoid
      )
      viewer.scene.globe.ellipsoid.geodeticSurfaceNormal(up,up)
      const shader=floorShader(center,up)
      applyModelLighting(shader,atmosphereFor(callbacks.current.solar))
      model.customShader=shader
      floorShaders.set(item.id,{shader,rise:item.floorRise ?? 3.66})
      updateFloor()
      model.errorEvent.addEventListener(() => {
        if (alive) {
          canvas.dataset.failedModels = [canvas.dataset.failedModels,item.id].filter(Boolean).join(',')
          callbacks.current.onModelError?.(item.id)
        }
      })
      model.readyEvent.addEventListener(() => {
        if (alive) {
          canvas.dataset.loadedModels = [...models].filter(([,entry])=>entry.ready).map(([key])=>key).join(',')
          callbacks.current.onModelReady?.(item.id)
        }
      })
      viewer.scene.primitives.add(model)
      models.set(item.id,model)
      viewer.scene.requestRender()
    }

    {
      for (const item of properties) {
        const label = viewer.entities.add({
          id:item.id,position:Cartesian3.fromDegrees(item.lng,item.lat,23),
          label:{text:item.name,font:'600 15px system-ui',showBackground:true,backgroundColor:ink.withAlpha(.91),
            style:LabelStyle.FILL,verticalOrigin:VerticalOrigin.BOTTOM,pixelOffset:new Cartesian2(0,-11),disableDepthTestDistance:Infinity,distanceDisplayCondition:new DistanceDisplayCondition(0,23000)},
          billboard:{image:pinImage,width:28,height:38,verticalOrigin:VerticalOrigin.BOTTOM,disableDepthTestDistance:Infinity,distanceDisplayCondition:new DistanceDisplayCondition(700,Infinity)}
        })
        labels.set(item.id,label)

      }
    }

    async function start() {
      if(googleKey && photorealistic) {
        try {
          const tiles=await createGooglePhotorealistic3DTileset({key:googleKey,onlyUsingWithGoogleGeocoder:true},{
            maximumScreenSpaceError:matchMedia('(pointer:coarse)').matches?27:18,
            cacheBytes:256*1024*1024,maximumCacheOverflowBytes:96*1024*1024
          })
          if(!alive){tiles.destroy();return}
          viewer.scene.globe.show=false
          viewer.scene.primitives.add(tiles)
          googleActive=true
          const available=await new Promise(resolve=>{
            const unsubscribe=tiles.tileVisible.addEventListener(()=>finish(true))
            const finish=value=>{clearTimeout(imageryTimer);unsubscribe();resolve(value)}
            imageryTimer=setTimeout(()=>finish(false),9000)
            active.cancelTiles=()=>finish(false)
            if(callbacks.current.selected && !callbacks.current.showNearby) flyTo(callbacks.current.property)
          })
          if(!alive)return
          if(available) callbacks.current.onImageryStatus('google')
          else {
            viewer.scene.primitives.remove(tiles)
            viewer.scene.globe.show=true
            googleActive=false
          }
        } catch {if(!alive)return}
      }
      if(!googleActive) {
        loadImagery(callbacks.current.basemap)
        if(callbacks.current.selected && !callbacks.current.showNearby) flyTo(callbacks.current.property)
      }
      for (const item of properties) {
        if (item.overlay) loadModel(item).catch(() => {
          if (alive) {
          canvas.dataset.failedModels = [canvas.dataset.failedModels,item.id].filter(Boolean).join(',')
          callbacks.current.onModelError?.(item.id)
        }
        })
      }
    }

    const skyEffects = shootingStars.current
    viewer.scene.postRender.addEventListener(()=>{
      const {camera,globe,skyBox} = viewer.scene
      const fov = camera.frustum.fovy
      let skyHeight = 0
      if (skyBox?.show && fov) {
        const radius = globe.ellipsoid.maximumRadius
        const height = Math.max(0,camera.positionCartographic.height)
        const horizonPitch = -Math.acos(radius/(radius+height))
        const horizon = .5-Math.tan(horizonPitch-camera.pitch)/(2*Math.tan(fov/2))
        skyHeight = Math.round(CesiumMath.clamp(horizon,0,.4)*canvas.clientHeight)
      }
      const clipHeight = `${skyHeight}px`
      if (skyEffects.style.height!==clipHeight) skyEffects.style.height=clipHeight
      skyEffects.hidden = skyHeight<100
    })
    viewer.scene.renderError.addEventListener(() => {if (alive) callbacks.current.onStatus('unavailable')})
    callbacks.current.onStatus('ready')
    start()
    return () => {
      alive = false
      stopAutoOrbit()
      canvas.removeEventListener('pointerdown',stopAutoOrbit)
      canvas.removeEventListener('wheel',stopAutoOrbit)
      active.cancelTiles?.()
      if (controller.current === active) controller.current = null
      if (state.current === active) state.current = null
      handler.destroy()
      viewer.destroy()
      for(const {shader} of floorShaders.values()) if(!shader.isDestroyed()) shader.destroy()
    }
  },[properties,controller,photorealistic])

  useEffect(() => {
    if(!photorealistic) state.current?.loadImagery(basemap)
  },[basemap,photorealistic])

  useEffect(() => {state.current?.highlight(selected)},[selected])
  useEffect(() => {state.current?.updateFloor()},[selected,level,photorealistic])

  useEffect(() => {
    if (showNearby) state.current?.neighbourhoodView(property,radius)
  },[showNearby,property,radius,photorealistic])

  useEffect(() => {
    const current = state.current
    if (!current || !showNearby) return
    const {viewer,pinImage} = current
    const position = Cartesian3.fromDegrees(property.lng,property.lat)
    const boundary = !photorealistic && viewer.entities.add({position,ellipse:{
      semiMajorAxis:radius*1000,semiMinorAxis:radius*1000,material:accent.withAlpha(.17),
      outline:true,outlineColor:accent,height:0
    }})
    const site = viewer.entities.add({position,point:{pixelSize:13,color:accent,outlineColor:ink,outlineWidth:2}})
    const heightReference = photorealistic ? HeightReference.CLAMP_TO_3D_TILE : HeightReference.NONE
    const entries = facilities.map(item => viewer.entities.add({
      id:`poi:${item.id}`,position:Cartesian3.fromDegrees(item.lng,item.lat),
      billboard:{image:pinImage,width:22,height:30,verticalOrigin:VerticalOrigin.BOTTOM,disableDepthTestDistance:Infinity,heightReference},
      label:{text:item.name,font:'600 13px system-ui',showBackground:true,backgroundColor:ink,verticalOrigin:VerticalOrigin.BOTTOM,pixelOffset:new Cartesian2(0,-33),disableDepthTestDistance:Infinity,heightReference}
    }))
    viewer.scene.requestRender()
    return () => {
      if (viewer.isDestroyed()) return
      for (const entity of [boundary,site,...entries]) if(entity) viewer.entities.remove(entity)
      viewer.scene.requestRender()
    }
  },[showNearby,photorealistic,property,radius,facilities])

  useEffect(() => {
    const viewer = state.current?.viewer
    if (!viewer || !showNearby) return
    for (const item of facilities) {
      const entity = viewer.entities.getById(`poi:${item.id}`)
      const isActive = item.id===facility?.id || item.id===hoveredFacility
      entity.billboard.width = isActive ? 28 : 22
      entity.billboard.height = isActive ? 38 : 30
      entity.label.backgroundColor = isActive ? activePinLabel : ink
      entity.label.pixelOffset = new Cartesian2(0,isActive ? -41 : -33)
    }
    viewer.scene.requestRender()
  },[showNearby,photorealistic,property,radius,facilities,facility,hoveredFacility])

  useEffect(() => {
    const current = state.current
    if (!current) return
    const atmosphere=atmosphereFor(solar)
    current.exposure=.57+.43*atmosphere.daylight
    for (const {shader} of current.floorShaders.values()) applyModelLighting(shader,atmosphere)
    current.viewer.clock.currentTime = JulianDate.fromDate(solar.instant)
    if(current.layerKind==='satellite' && current.imageryLayer) current.imageryLayer.brightness=current.exposure
    const {scene} = current.viewer
    const darkness = CesiumMath.clamp((-solar.altitude-.014)/.195,0,1)
    if (scene.skyAtmosphere) {
      scene.skyAtmosphere.show = darkness<1
      scene.skyAtmosphere.brightnessShift = -.9*darkness
      scene.skyAtmosphere.hueShift = -.012*atmosphere.twilight
    }
    if (scene.skyBox) scene.skyBox.show = darkness>.85
    scene.backgroundColor = Color.fromCssColorString(darkness>.85 ? '#030917' : '#081e18')
    current.viewer.scene.requestRender()
  },[solar,photorealistic])

  return <div className="cesium-map-layout">
    <div className="photorealism" ref={host} onPointerLeave={showNearby ? ()=>onFacilityHover('') : undefined} aria-label="Property globe with interactive 3D buildings and neighbourhood markers"/>
    <div className="map-shooting-stars" ref={shootingStars} hidden aria-hidden="true"/>
    <div ref={credits} className="map-attribution" aria-label="Map attribution"/>
  </div>
}
