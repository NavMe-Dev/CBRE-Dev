import {SkyBox} from 'cesium'

let sources

function drawFace(seed) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#030816'
  ctx.fillRect(0,0,512,512)
  function random() {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    return (seed>>>0)/4294967296
  }
  for (let index=0;index<165;index++) {
    const x=5+random()*502
    const y=5+random()*502
    const intensity=random()
    const radius=.48+Math.pow(intensity,4)*1.6
    if (intensity>.88) {
      const glow=ctx.createRadialGradient(x,y,0,x,y,radius*2.7)
      glow.addColorStop(0,'rgba(160,191,255,.42)')
      glow.addColorStop(1,'rgba(160,191,255,0)')
      ctx.fillStyle=glow
      ctx.fillRect(x-radius*2.7,y-radius*2.7,radius*5.4,radius*5.4)
    }
    ctx.fillStyle=`rgba(232,241,255,${.42+intensity*.57})`
    ctx.beginPath()
    ctx.arc(x,y,radius,0,2*Math.PI)
    ctx.fill()
  }
  return canvas
}

export function createNightSky() {
  sources ??= Object.fromEntries(
    ['positiveX','negativeX','positiveY','negativeY','positiveZ','negativeZ']
      .map((face,index)=>[face,drawFace(0x51a2c3+index*0x33139)])
  )
  return new SkyBox({sources,show:false})
}
