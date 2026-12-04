import {useEffect,useRef} from 'react'
import {
  ArcGisMapServerImageryProvider, createGooglePhotorealistic3DTileset, Cartographic, Viewer, Cartesian2, Cartesian3, Rectangle, Matrix4,
  HeadingPitchRange, HeadingPitchRoll, BoundingSphere, Color, Math as CesiumMath, LabelStyle,
  VerticalOrigin, ScreenSpaceEventHandler, ScreenSpaceEventType, Model, Transforms, JulianDate
} from 'cesium'
import 'cesium/Build/Cesium/Widgets/widgets.css'
import {googleKey,reducedMotion} from './settings'

const accent = Color.fromCssColorString('#d9efb6')
const ink = Color.fromCssColorString('#081e18')
const service = 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer'
const facilityColors = {Education:'#b2d8a2',Transit:'#a2d5ec',Healthcare:'#f1afb6',Shopping:'#efd99a'}

export default function EsriMap({properties,property,solar,onSelect,onFacility,onStatus,onImageryStatus,controller,flat,facilities,radius,facility}) {
  const host = useRef(null)
  const state = useRef(null)
  const callbacks = useRef(null)
  callbacks.current = {onSelect,onFacility,onStatus,onImageryStatus,property}

  useEffect(() => {
    let viewer
    let alive = true
    let flight = 0
    const models = new Map()
    let esriLayer
    let googleActive = false
    let imageryTimer
    const labels = new Map()
    const canvas = host.current

    try {
      window.CESIUM_BASE_URL = '/cesium/'
      viewer = new Viewer(canvas, {
        baseLayer:false, geocoder:false, timeline:false, animation:false, baseLayerPicker:false,
        navigationHelpButton:false, sceneModePicker:false, fullscreenButton:false, homeButton:false,
        selectionIndicator:false, infoBox:false, scene3DOnly:!flat, requestRenderMode:true, maximumRenderTimeChange:Infinity
      })
      viewer.scene.backgroundColor = ink
      viewer.scene.globe.baseColor = Color.fromCssColorString('#324944')
      viewer.scene.fog.enabled = false
      viewer.resolutionScale = matchMedia('(pointer:coarse)').matches ? .8 : 1
      viewer.scene.screenSpaceCameraController.minimumZoomDistance = 45
      if (flat) viewer.scene.morphTo2D(0)
      else viewer.camera.setView({destination:Cartesian3.fromDegrees(-81,31,3800000)})
    } catch {
      if (viewer && !viewer.isDestroyed()) viewer.destroy()
      callbacks.current.onStatus('unavailable')
      return
    }

    function flyTo(item, wide = false, done) {
      if (!alive || flat) return
      const count = ++flight
      viewer.camera.cancelFlight()
      viewer.camera.flyToBoundingSphere(new BoundingSphere(Cartesian3.fromDegrees(item.lng,item.lat,(googleActive ? 205 : 0)+9),43), {
        offset:new HeadingPitchRange(CesiumMath.toRadians(item.cameraHeading ?? 247),CesiumMath.toRadians(wide ? -58 : -34),wide ? 17000 : 250),
        duration:reducedMotion() ? 0 : wide ? 1.7 : 1.65,
        complete:() => {if (alive && count === flight) done?.()}
      })
      viewer.scene.requestRender()
    }

    function highlight(id) {
      for (const [key,model] of models) {
        model.silhouetteSize = key === id ? 3 : key === callbacks.current.property.id ? 1.6 : 0
      }
      for (const [key,label] of labels) label.label.fillColor = key === id ? accent : Color.WHITE
      canvas.style.cursor = id ? 'pointer' : ''
      viewer.scene.requestRender()
    }

    function identify(position) {
      const id = viewer.scene.pick(position)?.id
      return typeof id === 'string' ? id : id?.id
    }

    const handler = new ScreenSpaceEventHandler(viewer.scene.canvas)
    handler.setInputAction(({endPosition}) => highlight(identify(endPosition)),ScreenSpaceEventType.MOUSE_MOVE)
    handler.setInputAction(({position}) => {
      const id = identify(position)
      if (flat) {
        if (id?.startsWith('poi:')) callbacks.current.onFacility(id.slice(4))
        return
      }
      const picked = properties.find(item => item.id === id)
      if (!picked) return
      if (picked.id === callbacks.current.property.id) flyTo(picked)
      callbacks.current.onSelect(picked.id)
    },ScreenSpaceEventType.LEFT_CLICK)

    const active = {
      viewer, flyTo, highlight, models,
      stop:() => { flight++; viewer.camera.cancelFlight() },
      zoom:step => {viewer.camera.zoomIn(viewer.camera.positionCartographic.height * step);viewer.scene.requestRender()}
    }
    state.current = active
    controller.current = active

    async function loadImagery() {
      try {
        const provider = await ArcGisMapServerImageryProvider.fromUrl(service,{enablePickFeatures:false})
        if (!alive) return
        provider.errorEvent.addEventListener(error => {
          if (alive && error.timesRetried === 0) callbacks.current.onImageryStatus('unavailable')
        })
        esriLayer = viewer.imageryLayers.addImageryProvider(provider)
        active.imageryLayer = esriLayer
        if(active.solar && !flat) esriLayer.brightness=.42+active.solar.daylight*.58
        callbacks.current.onImageryStatus('ready')
        viewer.scene.requestRender()
      } catch {
        if (alive) callbacks.current.onImageryStatus('unavailable')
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
      const center = Cartesian3.fromDegrees(item.lng,item.lat,ground)
      const heading = new HeadingPitchRoll(CesiumMath.toRadians(item.heading ?? 0),0,0)
      const transform = Transforms.headingPitchRollToFixedFrame(center,heading)
      const [depth,length] = item.overlayScale ?? [1,1]
      Matrix4.multiplyByScale(transform,new Cartesian3(depth,length,1),transform)
      const model = await Model.fromGltfAsync({
        url:item.overlay,id:item.id,modelMatrix:transform,
        incrementallyLoadTextures:true,silhouetteColor:accent,
        silhouetteSize:item.id === callbacks.current.property.id ? 1.6 : 0
      })
      if (!alive) {model.destroy();return}
      model.errorEvent.addEventListener(() => {
        if (alive) canvas.dataset.failedModels = [canvas.dataset.failedModels,item.id].filter(Boolean).join(',')
      })
      model.readyEvent.addEventListener(() => {
        if (alive) canvas.dataset.loadedModels = [...models].filter(([,entry])=>entry.ready).map(([key])=>key).join(',')
      })
      viewer.scene.primitives.add(model)
      models.set(item.id,model)
      viewer.scene.requestRender()
    }

    if (!flat) {
      for (const item of properties) {
        const label = viewer.entities.add({
          id:item.id,position:Cartesian3.fromDegrees(item.lng,item.lat,23),
          label:{text:item.name,font:'600 15px system-ui',showBackground:true,backgroundColor:ink.withAlpha(.91),
            style:LabelStyle.FILL,verticalOrigin:VerticalOrigin.BOTTOM,pixelOffset:new Cartesian2(0,-6)}
        })
        labels.set(item.id,label)

      }
    }

    async function start() {
      if(googleKey && !flat) {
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
            flyTo(callbacks.current.property,true,()=>flyTo(callbacks.current.property))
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
        loadImagery()
        if(!flat) flyTo(callbacks.current.property,true,()=>flyTo(callbacks.current.property))
      }
      for (const item of flat ? [] : properties) {
        if (item.overlay) loadModel(item).catch(() => {
          if (alive) canvas.dataset.failedModels = [canvas.dataset.failedModels,item.id].filter(Boolean).join(',')
        })
      }
    }

    viewer.scene.renderError.addEventListener(() => {if (alive) callbacks.current.onStatus('unavailable')})
    callbacks.current.onStatus('ready')
    start()
    return () => {
      alive = false
      active.cancelTiles?.()
      if (controller.current === active) controller.current = null
      if (state.current === active) state.current = null
      handler.destroy()
      viewer.destroy()
    }
  },[properties,controller,flat])

  const lastProperty = useRef(property)
  useEffect(() => {
    const current = state.current
    if (!current || flat || lastProperty.current === property) return
    lastProperty.current = property
    current.highlight(property.id)
    current.flyTo(property)
  },[property,flat])

  useEffect(() => {
    const current = state.current
    if (!current || !flat) return
    const {viewer} = current
    const vertical = radius/110
    const horizontal = vertical/Math.cos(CesiumMath.toRadians(property.lat))
    viewer.camera.setView({destination:Rectangle.fromDegrees(property.lng-horizontal*1.2,property.lat-vertical*1.2,property.lng+horizontal*1.2,property.lat+vertical*1.2)})
    viewer.scene.requestRender()
  },[flat,property,radius])

  useEffect(() => {
    const current = state.current
    if (!current || !flat) return
    const {viewer} = current
    const position = Cartesian3.fromDegrees(property.lng,property.lat)
    const boundary = viewer.entities.add({position,ellipse:{
      semiMajorAxis:radius*1000,semiMinorAxis:radius*1000,material:accent.withAlpha(.17),
      outline:true,outlineColor:accent,height:0
    }})
    const site = viewer.entities.add({position,point:{pixelSize:13,color:accent,outlineColor:ink,outlineWidth:2}})
    const entries = facilities.map(item => viewer.entities.add({
      id:`poi:${item.id}`,position:Cartesian3.fromDegrees(item.lng,item.lat),
      point:{pixelSize:item.id===facility?.id?16:11,color:Color.fromCssColorString(facilityColors[item.category] ?? '#d9efb6'),outlineColor:ink,outlineWidth:2},
      label:{text:item.name,font:'600 13px system-ui',showBackground:true,backgroundColor:ink,verticalOrigin:VerticalOrigin.BOTTOM,pixelOffset:new Cartesian2(0,-10)}
    }))
    viewer.scene.requestRender()
    return () => {
      if (viewer.isDestroyed()) return
      for (const entity of [boundary,site,...entries]) viewer.entities.remove(entity)
    }
  },[flat,property,radius,facilities,facility])

  useEffect(() => {
    const current = state.current
    if (!current) return
    current.solar = solar
    current.viewer.clock.currentTime = JulianDate.fromDate(solar.instant)
    if(current.imageryLayer && !flat) current.imageryLayer.brightness=.42+solar.daylight*.58
    current.viewer.scene.requestRender()
  },[solar,flat])

  return <div className="photorealism" ref={host} aria-label={flat ? 'Esri neighbourhood map with facility markers' : 'Esri satellite map with interactive 3D property models'} />
}
