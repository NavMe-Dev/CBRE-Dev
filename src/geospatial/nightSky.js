import {SkyBox} from 'cesium'

let sources

function drawFace() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#030816'
  ctx.fillRect(0,0,512,512)
  return canvas
}

export function createNightSky() {
  sources ??= Object.fromEntries(
    ['positiveX','negativeX','positiveY','negativeY','positiveZ','negativeZ']
      .map(face=>[face,drawFace()])
  )
  return new SkyBox({sources,show:false})
}
