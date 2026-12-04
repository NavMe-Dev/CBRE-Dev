import {useEffect,useRef} from 'react'
import {
  Viewer, createGooglePhotorealistic3DTileset, Resource, Cartesian2, Cartesian3, Cartographic,
  HeadingPitchRange, HeadingPitchRoll, BoundingSphere, Color, Math as CesiumMath, LabelStyle,
  VerticalOrigin, HeightReference, ScreenSpaceEventHandler, ScreenSpaceEventType,
  Model, Transforms, JulianDate
} from 'cesium'
import 'cesium/Build/Cesium/Widgets/widgets.css'
import {mapsKey,reducedMotion} from './settings'

const accent = Color.fromCssColorString('#d9efb6')
const ink = Color.fromCssColorString('#081e18')

export default function PhotorealisticMap({properties,property,solar,onSelect,onStatus,controller}) {
  const host = useRef(null)
  const state = useRef(null)
  const callbacks = useRef({onSelect,onStatus,property})
  callbacks.current = {onSelect,onStatus,property}

  useEffect(() => {
    let viewer
    let handler
    let alive = true
    let flight = 0
    const models = new Map()
    const labels = new Map()
    const canvas = host.current
    const resolve = result => { if (alive) callbacks.current.onStatus(result) }

    try {
      window.CESIUM_BASE_URL = '/cesium/'
      viewer = new Viewer(canvas, {
        globe:false, baseLayer:false, geocoder:false, timeline:false,
        animation:false, baseLayerPicker:false, navigationHelpButton:false, sceneModePicker:false,
        fullscreenButton:false, homeButton:false, selectionIndicator:false, infoBox:false,
        requestRenderMode:true, maximumRenderTimeChange:Infinity
      })
      viewer.scene.backgroundColor = ink
      viewer.scene.fog.enabled = false
      viewer.resolutionScale = matchMedia('(pointer:coarse)').matches ? .73 : 1
      viewer.scene.screenSpaceCameraController.inertiaSpin = .83
      viewer.scene.screenSpaceCameraController.inertiaZoom = .8
      viewer.camera.setView({destination:Cartesian3.fromDegrees(-81, 31, 6500000)})
    } catch {
      resolve('unavailable')
      return
    }

    function flyTo(item, wide = false, done) {
      if (!alive) return
      const count = ++flight
      viewer.camera.cancelFlight()
      const ground = models.get(item.id)?.ground ?? 210
      viewer.camera.flyToBoundingSphere(new BoundingSphere(Cartesian3.fromDegrees(item.lng,item.lat,ground+14), 55), {
        offset:new HeadingPitchRange(CesiumMath.toRadians(25),CesiumMath.toRadians(wide ? -55 : -29),wide ? 24000 : 360),
        duration:reducedMotion() ? 0 : wide ? 2.2 : 2.0,
        complete:() => {if (alive && count === flight) done?.()}
      })
      viewer.scene.requestRender()
    }

    function highlight(id) {
      for (const [key,{model}] of models) {
        model.silhouetteSize = key === id ? 2 : key === callbacks.current.property.id ? 1 : 0
        model.silhouetteColor = accent
      }
      for (const [key,label] of labels) label.label.fillColor = key === id ? accent : Color.WHITE
      canvas.style.cursor = id ? 'pointer' : ''
      viewer.scene.requestRender()
    }

    function identify(position) {
      const id = viewer.scene.pick(position)?.id
      return typeof id === 'string' ? id : id?.id
    }

    handler = new ScreenSpaceEventHandler(viewer.scene.canvas)
    handler.setInputAction(({endPosition}) => highlight(identify(endPosition)),ScreenSpaceEventType.MOUSE_MOVE)
    handler.setInputAction(({position}) => {
      const picked = properties.find(item => item.id === identify(position))
      if (picked) {
        if (picked.id === callbacks.current.property.id) flyTo(picked)
        else callbacks.current.onSelect(picked.id)
      }
    },ScreenSpaceEventType.LEFT_CLICK)

    const active = {
      viewer, flyTo, highlight, models, ready:false,
      stop:() => { flight++; viewer.camera.cancelFlight() },
      zoom:step => { viewer.camera.zoomIn(viewer.camera.positionCartographic.height * step); viewer.scene.requestRender() }
    }
    state.current = active
    controller.current = active
    let readinessDeadline
    let hasTiles = false

    async function start() {
      try {
        const tiles = await createGooglePhotorealistic3DTileset({key:mapsKey,onlyUsingWithGoogleGeocoder:true},{
          maximumScreenSpaceError:viewer.resolutionScale < 1 ? 28 : 18,
          cacheBytes:(viewer.resolutionScale < 1 ? 160 : 384)*1024*1024,
          maximumCacheOverflowBytes:128*1024*1024
        })
        if (!alive) {tiles.destroy();return}
        viewer.scene.primitives.add(tiles)
        const markTiles = () => {
          if (hasTiles || !alive) return
          hasTiles = true
          clearTimeout(readinessDeadline)
          resolve('ready')
        }
        tiles.tileVisible.addEventListener(markTiles)
        readinessDeadline = setTimeout(() => { if (!hasTiles) resolve('unavailable') },22000)

        for (const item of properties) {
          const label = viewer.entities.add({
            id:item.id,
            position:Cartesian3.fromDegrees(item.lng,item.lat,13),
            label:{
              text:item.name, font:'600 15px system-ui', showBackground:true, backgroundColor:ink.withAlpha(.92),
              outlineWidth:1, style:LabelStyle.FILL, verticalOrigin:VerticalOrigin.BOTTOM,
              pixelOffset:new Cartesian2(0,-8), heightReference:HeightReference.RELATIVE_TO_3D_TILE,
              disableDepthTestDistance:Number.POSITIVE_INFINITY
            }
          })
          labels.set(item.id,label)
        }
        active.ready = true
        const initial = callbacks.current.property
        flyTo(initial,true,() => flyTo(callbacks.current.property))
        for (const item of properties) {
          if (!item.overlay) continue
          loadModel(item).catch(() => {})
        }
      } catch {
        resolve('unavailable')
      }
    }

    async function loadModel(item) {
      const coordinates = Cartographic.fromDegrees(item.lng + .00031,item.lat - .00021)
      const [sample] = await viewer.scene.sampleHeightMostDetailed([coordinates])
      if (!alive) return
      if (!Number.isFinite(sample?.height)) return
      const ground = sample.height
      const center = Cartesian3.fromDegrees(item.lng,item.lat,ground)
      const heading = new HeadingPitchRoll(CesiumMath.toRadians(item.heading ?? 0),0,0)
      const model = await Model.fromGltfAsync({
        url:new Resource({url:item.overlay}),
        id:item.id, modelMatrix:Transforms.headingPitchRollToFixedFrame(center,heading),
        incrementallyLoadTextures:true, silhouetteColor:accent,
        silhouetteSize:item.id === callbacks.current.property.id ? 1 : 0
      })
      if (!alive) {model.destroy();return}
      viewer.scene.primitives.add(model)
      models.set(item.id,{model,ground})
      viewer.scene.requestRender()
    }

    const onRenderError = () => resolve('unavailable')
    viewer.scene.renderError.addEventListener(onRenderError)
    start()
    return () => {
      alive = false
      clearTimeout(readinessDeadline)
      controller.current = null
      state.current = null
      handler.destroy()
      viewer.destroy()
    }
  },[properties,controller])

  useEffect(() => {
    const current = state.current
    if (!current?.ready) return
    current.highlight(property.id)
    current.flyTo(property)
  },[property])

  useEffect(() => {
    const current = state.current
    if (!current) return
    current.viewer.clock.currentTime = JulianDate.fromDate(solar.instant)
    current.viewer.scene.requestRender()
  },[solar])

  return <div className="photorealism" ref={host} aria-label="Google Photorealistic 3D map of the Charlotte properties" />
}
