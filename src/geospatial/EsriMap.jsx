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
const nightSkyAltitude = -.21

function applyModelLighting(shader,atmosphere) {
  shader.setUniform('u_exposure',.58+.42*atmosphere.daylight)
  shader.setUniform('u_warmth',atmosphere.dawn+atmosphere.dusk)
}

function pinDimensions(touch,compact=false) {
  if (compact) return touch ? {width:24,height:33} : {width:19,height:26}
  return touch ? {width:28,height:38} : {width:23,height:31}
}

function createPropertyPin({
  fill='#ea4335',outlineColor='#c72b1f',center='#b8170d'
}={}) {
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
  ctx.fillStyle = fill
  ctx.fill(outline)
  ctx.strokeStyle = outlineColor
  ctx.stroke(outline)
  ctx.beginPath()
  ctx.arc(14,14,5,0,2*Math.PI)
  ctx.fillStyle = center
  ctx.fill()
  return canvas
}

function floorShader(origin,up,referenceMaterials) {
  return new CustomShader({
    uniforms:{
      u_exposure:{type:UniformType.FLOAT,value:1},
      u_warmth:{type:UniformType.FLOAT,value:0},
      u_origin:{type:UniformType.VEC3,value:origin},
      u_up:{type:UniformType.VEC3,value:up},
      u_floorBand:{type:UniformType.VEC2,value:new Cartesian2(-1000,-999)},
      u_focusPosition:{type:UniformType.VEC3,value:new Cartesian3()},
      u_focusRight:{type:UniformType.VEC3,value:new Cartesian3(1,0,0)},
      u_focusForward:{type:UniformType.VEC3,value:new Cartesian3(0,0,1)},
      u_focusRadii:{type:UniformType.VEC3,value:new Cartesian3(1,1,1)},
      u_focusEnabled:{type:UniformType.FLOAT,value:0}
    },
    fragmentShaderText:`
      void fragmentMain(FragmentInput fsInput,inout czm_modelMaterial material) {
        float h=dot(fsInput.attributes.positionWC-u_origin,u_up);
        float selected=smoothstep(u_floorBand.x,u_floorBand.x+.32,h)*
          (1.0-smoothstep(u_floorBand.y-.32,u_floorBand.y,h));
        float masonry=smoothstep(.17,.48,material.diffuse.r)*
          smoothstep(.015,.12,material.diffuse.r-material.diffuse.b);
        vec3 focusDelta=fsInput.attributes.positionWC-u_focusPosition;
        float focusDistance=length(vec3(
          dot(focusDelta,u_focusRight)/u_focusRadii.x,
          dot(focusDelta,u_up)/u_focusRadii.y,
          dot(focusDelta,u_focusForward)/u_focusRadii.z
        ));
        float focused=(1.0-smoothstep(.76,1.0,focusDistance))*u_focusEnabled;
        float focusRim=(smoothstep(.70,.77,focusDistance)*(1.0-smoothstep(.77,.84,focusDistance))+
          smoothstep(.96,1.03,focusDistance)*(1.0-smoothstep(1.03,1.10,focusDistance)))*u_focusEnabled;
        ${referenceMaterials ? 'material.emissive+=material.diffuse * (.08 + .27 * u_exposure);' :
          'material.diffuse=mix(material.diffuse,vec3(.52,.48,.42),masonry*.24);'}
        material.diffuse*=u_exposure*mix(vec3(1.0),vec3(1.15,0.96,0.8),u_warmth);
        material.diffuse=mix(material.diffuse,vec3(.92,.57,.27),selected*.30);
        material.emissive+=vec3(.23,.105,.035)*selected*.62;
        material.diffuse=mix(material.diffuse,vec3(.96,.66,.36),focused*.12);
        material.emissive+=vec3(.48,.22,.07)*focusRim*.55;
      }
    `
  })
}

export default function EsriMap({properties,property,solar,onSelect,onFloorClick,onFacility,onFacilityHover,onStatus,onImageryStatus,onModelError,onModelReady,onOrbitChange,controller,facilities,frameDestinations=facilities,radius,facility,hoveredFacility,selected,basemap,showNearby,level,paused=false}) {
  const photorealistic = basemap==='photorealistic'
  const nightSkyVisible = solar.altitude < nightSkyAltitude
  const host = useRef(null)
  const credits = useRef(null)
  const shootingStars = useRef(null)
  const starField = useRef(null)
  const state = useRef(null)
  const callbacks = useRef(null)
  callbacks.current = {onSelect,onFloorClick,onFacility,onFacilityHover,onStatus,onImageryStatus,onModelError,onModelReady,onOrbitChange,property,selected,basemap,level,showNearby,solar,frameDestinations}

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
    let amenityPin
    let pendingFeatureFocus
    const labels = new Map()
    const pinImage = createPropertyPin()
    const mainPinImage = createPropertyPin({fill:'#fff',outlineColor:'#173b33',center:'#173b33'})
    const modelPinImage = createPropertyPin({fill:'#3184ec',outlineColor:'#103d79',center:'#103d79'})
    const touch = matchMedia('(pointer:coarse)').matches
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
      if (viewer.scene.moon) viewer.scene.moon.show = false
      viewer.scene.backgroundColor = ink
      viewer.scene.globe.baseColor = Color.fromCssColorString('#e3eae2')
      viewer.scene.fog.enabled = false
      viewer.resolutionScale = touch ? .8 : 1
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

    function flyTo(item,context=false,onSettled,{heading=0,point,pitch,range,orbit=false,feature,featureLabel,focusRadii}={}) {
      if (!alive) return
      if (item.mapOnly) {
        nearby(item,.55)
        return
      }
      const count = ++flight
      pendingFeatureFocus = feature ? {item,point,feature,featureLabel,focusRadii} : null
      if(amenityPin) {
        viewer.entities.remove(amenityPin)
        amenityPin=null
      }
      for(const {shader} of floorShaders.values()) shader.setUniform('u_focusEnabled',0)
      viewer.camera.cancelFlight()
      unlockOrbit()
      const height = heights.get(item.id) ?? (googleActive ? 205 : 0)
      const target = Cartesian3.fromDegrees(item.lng,item.lat,height+8)
      const model = models.get(item.id)
      if (point && model) {
        const localPoint = Matrix4.multiplyByPoint(gltfToModel,Cartesian3.fromArray(point),new Cartesian3())
        Matrix4.multiplyByPoint(model.modelMatrix,localPoint,target)
        const shader = floorShaders.get(item.id)?.shader
        if (feature && shader) {
          const rightPoint = Matrix4.multiplyByPoint(gltfToModel,Cartesian3.fromArray([point[0]+1,point[1],point[2]]),new Cartesian3())
          const forwardPoint = Matrix4.multiplyByPoint(gltfToModel,Cartesian3.fromArray([point[0],point[1],point[2]+1]),new Cartesian3())
          const rightWorld=Matrix4.multiplyByPoint(model.modelMatrix,rightPoint,new Cartesian3())
          const forwardWorld=Matrix4.multiplyByPoint(model.modelMatrix,forwardPoint,new Cartesian3())
          const right=Cartesian3.normalize(Cartesian3.subtract(rightWorld,target,new Cartesian3()),new Cartesian3())
          const forward=Cartesian3.normalize(Cartesian3.subtract(forwardWorld,target,new Cartesian3()),new Cartesian3())
          const surface=Cartesian3.fromDegrees(item.lng,item.lat)
          const up=viewer.scene.globe.ellipsoid.geodeticSurfaceNormal(surface,new Cartesian3())
          const radii=focusRadii ? Cartesian3.fromArray(focusRadii) :
            feature==='parking' ? new Cartesian3(42,2.5,8) : new Cartesian3(5,3.5,5)
          for(const [id,{shader:otherShader}] of floorShaders) otherShader.setUniform('u_focusEnabled',id===item.id?1:0)
          shader.setUniform('u_focusPosition',target)
          shader.setUniform('u_focusRight',right)
          shader.setUniform('u_focusForward',forward)
          shader.setUniform('u_up',up)
          shader.setUniform('u_focusRadii',radii)
          const pinPosition=Cartesian3.add(target,Cartesian3.multiplyByScalar(up,4,new Cartesian3()),new Cartesian3())
          amenityPin=viewer.entities.add({
            id:'amenity-focus',position:pinPosition,
            billboard:{image:pinImage,...pinDimensions(touch),verticalOrigin:VerticalOrigin.BOTTOM,disableDepthTestDistance:Infinity},
            label:{
              text:featureLabel ?? (feature==='entry'?'Ground-floor lobby':'Surface parking'),
              font:'600 13px system-ui',showBackground:true,backgroundColor:ink,
              verticalOrigin:VerticalOrigin.BOTTOM,pixelOffset:new Cartesian2(0,-39),
              disableDepthTestDistance:Infinity
            }
          })
          viewer.scene.requestRender()
          pendingFeatureFocus=null
        }
      }
      if(!feature && amenityPin) {
        viewer.entities.remove(amenityPin)
        amenityPin=null
        for(const {shader} of floorShaders.values()) shader.setUniform('u_focusEnabled',0)
      }
      const closeup = Boolean(point && model)
      const offset = new HeadingPitchRange(
        CesiumMath.toRadians((item.cameraHeading ?? 250)+heading),
        CesiumMath.toRadians(pitch ?? (context ? -28 : item.id==='three-resource-square' ? -16 : -22)),
        range ?? (closeup ? 78 : item.cameraRange ? item.cameraRange*(canvas.clientWidth<560 ? 1.35 : 1) : context ? (canvas.clientWidth<560 ? 335 : 275) : (canvas.clientWidth<560 ? 175 : 145))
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

    function updateMapMarkers() {
      const {showNearby,property,selected}=callbacks.current
      const markerModels=showNearby || !selected
      const size=pinDimensions(touch)
      for (const item of properties) {
        const label=labels.get(item.id)
        const main=showNearby && item.id===property.id
        const modeled=showNearby && Boolean(item.overlay)
        label.billboard.image=modeled ? modelPinImage : main ? mainPinImage : pinImage
        label.billboard.distanceDisplayCondition=new DistanceDisplayCondition(
          showNearby || item.mapOnly ? 0 : 700,Infinity
        )
        label.label.distanceDisplayCondition=new DistanceDisplayCondition(0,main ? Infinity : item.mapOnly ? 2800 : 23000)
        label.label.pixelOffset=new Cartesian2(0,showNearby || item.mapOnly ? -size.height-4 : -11)
        const model=models.get(item.id)
        if (model) model.minimumPixelSize=markerModels ? 26 : 0
      }
      viewer.scene.requestRender()
    }

    function identify(hit) {
      const id = hit?.id
      return typeof id === 'string' ? id : id?.id
    }

    const handler = new ScreenSpaceEventHandler(viewer.scene.canvas)
    handler.setInputAction(({endPosition}) => {
      const id = identify(viewer.scene.pick(endPosition))
      highlight(id)
      if (callbacks.current.showNearby) callbacks.current.onFacilityHover(id?.startsWith('poi:') ? id.slice(4) : '')
    },ScreenSpaceEventType.MOUSE_MOVE)
    handler.setInputAction(({position}) => {
      const hit = viewer.scene.pick(position)
      const id = identify(hit)
      const {selected,level,showNearby,onFloorClick,onSelect,onFacility}=callbacks.current
      if (id?.startsWith('poi:')) {onFacility(id.slice(4));return}
      const picked = properties.find(item => item.id === id)
      if (!picked) return
      const band=floorShaders.get(id)
      if (!showNearby && onFloorClick && picked.interiorModel && id===selected && level>0 &&
          band?.buildingNodes.has(hit?.detail?.node) && viewer.scene.pickPositionSupported) {
        const point=viewer.scene.pickPosition(position)
        if (point) {
          const height=Cartesian3.dot(Cartesian3.subtract(point,band.center,new Cartesian3()),band.up)
          if (height>(level-1)*band.rise && height<level*band.rise) {
            onFloorClick(level)
            return
          }
        }
      }
      onSelect?.(picked.id)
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
      ++flight
      unlockOrbit()
      const points=[item,...callbacks.current.frameDestinations]
      const lons=points.map(point=>point.lng)
      const lats=points.map(point=>point.lat)
      const padding=Math.max(.14,Math.min(radius / 20,1))
      const west=Math.min(...lons)-.045*padding
      const east=Math.max(...lons)+.045*padding
      const south=Math.min(...lats)-.035*padding
      const north=Math.max(...lats)+.035*padding
      const mapBounds=canvas.getBoundingClientRect()
      const panelBounds=canvas.closest('.explorer-workspace')?.querySelector('.neighbourhood-panel')?.getBoundingClientRect()
      const leftInset=panelBounds && panelBounds.width < mapBounds.width / 2
        ? Math.max(0,panelBounds.right-mapBounds.left) / mapBounds.width : 0
      const westInset=(east-west)*leftInset / (1-leftInset)
      const bottomInset=panelBounds && panelBounds.width >= mapBounds.width / 2
        ? CesiumMath.clamp((mapBounds.bottom-panelBounds.top)/mapBounds.height,0,.55) : 0
      const southInset=(north-south)*bottomInset / (1-bottomInset)
      viewer.camera.cancelFlight()
      viewer.camera.flyTo({
        destination:Rectangle.fromDegrees(west-westInset,south-southInset,east,north),
        orientation:{heading:0,pitch:-CesiumMath.PI_OVER_TWO,roll:0},
        duration:reducedMotion()?0:1.15
      })
      viewer.scene.requestRender()
    }

    const active = {
      viewer, pinImage, touch, stopAutoOrbit, flyTo, highlight, models, floorShaders, regional, nearby, neighbourhoodView, loadImagery, rotateBuilding, unlockOrbit, modelView, updateFloor, updateMapMarkers, nearbyEntries:[],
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
      const shader=floorShader(center,up,item.id==='three-resource-square')
      applyModelLighting(shader,atmosphereFor(callbacks.current.solar))
      model.customShader=shader
      const buildingNodes=new WeakSet()
      floorShaders.set(item.id,{shader,rise:item.floorRise ?? 3.66,center,up,buildingNodes})
      updateFloor()
      model.errorEvent.addEventListener(() => {
        if (alive) {
          canvas.dataset.failedModels = [canvas.dataset.failedModels,item.id].filter(Boolean).join(',')
          callbacks.current.onModelError?.(item.id)
        }
      })
      model.readyEvent.addEventListener(() => {
        if (alive) {
          // Cesium model picks report the runtime node for the hit primitive.
          const collect = node => {
            if (!node) return
            buildingNodes.add(node)
            for (let index=0;index<node.children.length;index++) collect(node.getChild(index))
          }
          collect(model.getNode('Building')?._runtimeNode)
          canvas.dataset.loadedModels = [...models].filter(([,entry])=>entry.ready).map(([key])=>key).join(',')
          callbacks.current.onModelReady?.(item.id)
        }
      })
      viewer.scene.primitives.add(model)
      models.set(item.id,model)
      updateMapMarkers()
      if(pendingFeatureFocus?.item.id===item.id) {
        const {item:focusedItem,...focus}=pendingFeatureFocus
        pendingFeatureFocus=null
        flyTo(focusedItem,false,undefined,focus)
      }
    }

    {
      for (const item of properties) {
        const label = viewer.entities.add({
          id:item.id,position:Cartesian3.fromDegrees(item.lng,item.lat,item.mapOnly ? 0 : 23),
          label:{text:item.name,font:'600 15px system-ui',showBackground:true,backgroundColor:activePinLabel.withAlpha(.96),
            style:LabelStyle.FILL,verticalOrigin:VerticalOrigin.BOTTOM,pixelOffset:new Cartesian2(0,item.mapOnly ? (touch ? -48 : -40) : -11),disableDepthTestDistance:Infinity,distanceDisplayCondition:new DistanceDisplayCondition(0,item.mapOnly ? 2800 : 23000)},
          billboard:{image:pinImage,...pinDimensions(touch),verticalOrigin:VerticalOrigin.BOTTOM,disableDepthTestDistance:Infinity,distanceDisplayCondition:new DistanceDisplayCondition(item.mapOnly ? 0 : 700,Infinity)}
        })
        labels.set(item.id,label)

      }
    }

    async function start() {
      if(googleKey && photorealistic) {
        try {
          const tiles=await createGooglePhotorealistic3DTileset({key:googleKey,onlyUsingWithGoogleGeocoder:true},{
            maximumScreenSpaceError:touch ? 18 : 10,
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
    function separateNearbyLabels(entries) {
      if(!entries?.length) return
      const items=[]
      for(const entry of entries) {
        const position=entry.position?.getValue(viewer.clock.currentTime)
        if(!position) continue
        const point=viewer.scene.cartesianToCanvasCoordinates(position,new Cartesian2())
        if(!point) continue
        const text=entry.label.text?.getValue?.(viewer.clock.currentTime) ?? entry.label.text
        const width=Math.min(220,Math.max(72,String(text).length*7+14))
        const offset=new Cartesian2(0,-entry.billboard.height.getValue(viewer.clock.currentTime)-4)
        items.push({entry,x:point.x,y:point.y,width,height:22,offsetX:offset.x,offsetY:offset.y})
      }
      for(const [,propertyLabel] of labels) {
        const position=propertyLabel.position?.getValue(viewer.clock.currentTime)
        if(!position) continue
        const point=viewer.scene.cartesianToCanvasCoordinates(position,new Cartesian2())
        if(!point) continue
        const text=propertyLabel.label.text?.getValue?.(viewer.clock.currentTime) ?? propertyLabel.label.text
        items.push({x:point.x,y:point.y,width:Math.min(220,Math.max(72,String(text).length*7+14)),height:24,offsetX:0,offsetY:propertyLabel.label.pixelOffset.getValue(viewer.clock.currentTime).y,obstacle:true})
      }
      for(let pass=0;pass<18;pass++) {
        let moved=false
        for(let index=0;index<items.length;index++) {
          const first=items[index]
          if(first.obstacle) continue
          for(let otherIndex=index+1;otherIndex<items.length;otherIndex++) {
            const second=items[otherIndex]
            if(second.obstacle) {
              if(!first.offsetX && !first.offsetY) continue
            }
            const firstLeft=first.x+first.offsetX-first.width/2
            const firstRight=firstLeft+first.width
            const firstTop=first.y+first.offsetY-first.height/2
            const firstBottom=firstTop+first.height
            const secondLeft=second.x+(second.obstacle?second.offsetX:second.offsetX)-second.width/2
            const secondRight=secondLeft+second.width
            const secondTop=second.y+(second.obstacle?second.offsetY:second.offsetY)-second.height/2
            const secondBottom=secondTop+second.height
            if(firstRight<=secondLeft || secondRight<=firstLeft || firstBottom<=secondTop || secondBottom<=firstTop) continue
            const overlapX=Math.min(firstRight,secondRight)-Math.max(firstLeft,secondLeft)
            const overlapY=Math.min(firstBottom,secondBottom)-Math.max(firstTop,secondTop)
            if(overlapX<overlapY) {
              const direction=first.x<=second.x?-1:1
              first.offsetX+=direction*(overlapX/2+5)
            } else {
              first.offsetY-=overlapY+8
            }
            moved=true
          }
        }
        if(!moved) break
      }
      for(const item of items) {
        if(item.obstacle) continue
        item.offsetX=CesiumMath.clamp(item.offsetX,-180,180)
        item.offsetY=CesiumMath.clamp(item.offsetY,-145,-18)
        item.entry.label.pixelOffset=new Cartesian2(Math.round(item.offsetX),Math.round(item.offsetY))
      }
    }

    viewer.scene.postRender.addEventListener(()=>{
      const {camera,globe,skyBox} = viewer.scene
      separateNearbyLabels(active?.nearbyEntries)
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
      skyEffects.hidden = skyHeight<100 || callbacks.current.solar.altitude>=nightSkyAltitude
      const field=starField.current
      if(field && skyHeight>=100) {
        const ratio=Math.min(window.devicePixelRatio || 1,2)
        const width=canvas.clientWidth
        const height=skyHeight
        const pixelWidth=Math.round(width*ratio)
        const pixelHeight=Math.round(height*ratio)
        if(field.width!==pixelWidth || field.height!==pixelHeight) {
          field.width=pixelWidth
          field.height=pixelHeight
          field.style.width=`${width}px`
          field.style.height=clipHeight
          const context=field.getContext('2d')
          context.setTransform(ratio,0,0,ratio,0,0)
        }
      }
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
    const current = state.current
    if (!current) return
    if (paused) current.stopAutoOrbit()
    current.viewer.useDefaultRenderLoop = !paused
    if (!paused) current.viewer.scene.requestRender()
  },[paused,photorealistic])

  useEffect(() => {
    if(!photorealistic) state.current?.loadImagery(basemap)
  },[basemap,photorealistic])

  useEffect(() => {state.current?.highlight(selected)},[selected])
  useEffect(() => {state.current?.updateFloor()},[selected,level,photorealistic])
  useEffect(() => {state.current?.updateMapMarkers()},[selected,property,showNearby,photorealistic])

  useEffect(() => {
    if (showNearby) state.current?.neighbourhoodView(property,radius)
  },[showNearby,property,radius,photorealistic])

  useEffect(() => {
    const current = state.current
    if (!current || !showNearby) return
    const {viewer,pinImage,touch} = current
    const position = Cartesian3.fromDegrees(property.lng,property.lat)
    const boundary = !photorealistic && viewer.entities.add({position,ellipse:{
      semiMajorAxis:radius*1000,semiMinorAxis:radius*1000,material:accent.withAlpha(radius===20 ? .07 : .17),
      outline:true,outlineColor:accent,height:0
    }})
    const size = pinDimensions(touch,true)
    const heightReference = photorealistic ? HeightReference.CLAMP_TO_3D_TILE : HeightReference.NONE
    const entries = facilities.map(item => viewer.entities.add({
      id:`poi:${item.id}`,position:Cartesian3.fromDegrees(item.lng,item.lat),
      billboard:{image:pinImage,...size,verticalOrigin:VerticalOrigin.BOTTOM,disableDepthTestDistance:Infinity,heightReference},
      label:{text:item.name,font:'600 13px system-ui',showBackground:true,backgroundColor:ink,verticalOrigin:VerticalOrigin.BOTTOM,pixelOffset:new Cartesian2(0,-size.height-4),disableDepthTestDistance:Infinity,heightReference}
    }))
    current.nearbyEntries=entries
    viewer.scene.requestRender()
    return () => {
      if (viewer.isDestroyed()) return
      if(current) current.nearbyEntries=[]
      for (const entity of [boundary,...entries]) if(entity) viewer.entities.remove(entity)
      viewer.scene.requestRender()
    }
  },[showNearby,photorealistic,property,radius,facilities])

  useEffect(() => {
    const current=state.current
    if (!current || !showNearby) return
    const {viewer,touch}=current
    for (const item of facilities) {
      const entity = viewer.entities.getById(`poi:${item.id}`)
      const isActive = item.id===facility?.id || item.id===hoveredFacility
      const size=pinDimensions(touch,!isActive)
      entity.billboard.width = size.width
      entity.billboard.height = size.height
      entity.label.backgroundColor = isActive ? activePinLabel : ink
      entity.label.pixelOffset = new Cartesian2(0,-size.height-4)
    }
    viewer.scene.requestRender()
  },[showNearby,photorealistic,property,radius,facilities,facility,hoveredFacility])

  useEffect(()=>{
    if(!nightSkyVisible || paused) return
    const field=starField.current
    const context=field?.getContext('2d')
    if(!field || !context) return
    const motionReduced=reducedMotion()
    let frame
    let lastDraw=0
    let stars=[]
    let dimensions=''
    function randomGenerator() {
      let seed=0x5a17c9e3
      return () => {
        seed^=seed<<13
        seed^=seed>>>17
        seed^=seed<<5
        return (seed>>>0)/4294967296
      }
    }
    function draw(now) {
      if(!motionReduced) frame=requestAnimationFrame(draw)
      if(now-lastDraw<40) return
      lastDraw=now
      const ratio=Math.min(window.devicePixelRatio || 1,2)
      const width=field.width/ratio
      const height=field.height/ratio
      if(!width || !height) return
      const size=`${width}:${height}`
      if(size!==dimensions) {
        dimensions=size
        const random=randomGenerator()
        stars=Array.from({length:Math.floor(width*height/260)},()=>({
          x:random()*width,y:random()*height,radius:.22+random()*.38,
          speed:.25+random()*.6,drift:(random()-.5)*.12,
          phase:random()*Math.PI*2,twinkle:.45+random()*.55
        }))
      }
      const seconds=now/1000
      context.clearRect(0,0,width,height)
      for(const star of stars) {
        const x=((star.x+seconds*star.speed)%width+width)%width
        const y=((star.y+seconds*star.drift)%height+height)%height
        const shimmer=.55+.45*Math.sin(seconds*star.twinkle+star.phase)
        context.fillStyle=`rgba(226,237,255,${.35+shimmer*.5})`
        context.beginPath()
        context.arc(x,y,star.radius,0,2*Math.PI)
        context.fill()
      }
    }
    frame=requestAnimationFrame(draw)
    return ()=>cancelAnimationFrame(frame)
  },[nightSkyVisible,paused])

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
      scene.skyAtmosphere.brightnessShift = -.9*darkness+.9*atmosphere.dawn
      scene.skyAtmosphere.hueShift = solar.evening ? -.012*atmosphere.twilight : .012*atmosphere.dawn
    }
    if (scene.skyBox) scene.skyBox.show = nightSkyVisible
    scene.backgroundColor = Color.fromCssColorString(nightSkyVisible ? '#030917' : atmosphere.dawn>.08 ? '#536a7b' : '#081e18')
    current.viewer.scene.requestRender()
  },[solar,photorealistic,nightSkyVisible])

  return <div className="cesium-map-layout">
    <div className="photorealism" ref={host} onPointerLeave={showNearby ? ()=>onFacilityHover('') : undefined} aria-label="Property globe with interactive 3D buildings and neighbourhood markers"/>
    <div className="map-shooting-stars" ref={shootingStars} hidden aria-hidden="true">
      <canvas ref={starField}/>
      {Array.from({length:3},(_,index)=><span className="shooting-star" key={index}/>)}
    </div>
    <div ref={credits} className="map-attribution" aria-label="Map attribution"/>
  </div>
}
