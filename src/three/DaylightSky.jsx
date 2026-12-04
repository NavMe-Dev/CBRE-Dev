import {useMemo} from 'react'
import {BackSide,Color,Vector3} from 'three'

const vertexShader = `
varying vec3 direction;
void main(){
  direction=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`
const fragmentShader = `
varying vec3 direction;
uniform vec3 horizon;
uniform vec3 zenith;
uniform vec3 ground;
uniform vec3 glow;
uniform vec3 sunlight;
uniform vec3 sunDirection;
uniform float twilight;
uniform float daylight;
void main(){
  vec3 ray=normalize(direction);
  float elevation=smoothstep(0.,.72,ray.y);
  float aboveHorizon=smoothstep(-.21,.009,ray.y);
  vec3 sky=mix(horizon,zenith,elevation);
  float facing=max(0.,dot(ray,sunDirection));
  float horizonBand=1.-smoothstep(.018,.34,ray.y);
  float sunsetGlow=twilight*horizonBand*(.14+.56*pow(facing,5.));
  sky=mix(sky,glow,sunsetGlow);
  float halo=pow(facing,32.)*(.045+.20*twilight);
  float disk=smoothstep(.99994,.99998,facing)*step(0.,sunDirection.y);
  sky+=sunlight*(halo+disk*(.95+daylight));
  sky=mix(ground,sky,aboveHorizon);
  gl_FragColor=vec4(sky,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export function scenePalette(atmosphere) {
  const {daylight,twilight,golden,evening}=atmosphere
  const zenith=new Color('#111c30').lerp(new Color('#7699b8'),daylight)
  const horizon=new Color('#424a60').lerp(new Color('#d9e1e6'),daylight)
  const ground=new Color('#262b34').lerp(new Color('#b9c1c4'),daylight)
  const glow=new Color(evening?'#e9ae85':'#e5bfaf')
  const sunlight=new Color('#fff6e8').lerp(new Color(evening?'#ffc38f':'#ffd0a8'),golden*.66)
  const windowLight=new Color('#d3dfef').lerp(new Color('#f1f6fc'),daylight)
    .lerp(new Color(evening?'#ffe0bd':'#dce7f7'),Math.max(golden,twilight*.65)*.44)
  return {zenith,horizon,ground,glow,sunlight,windowLight}
}

export default function Atmosphere({solar,atmosphere,palette}) {
  const uniforms=useMemo(()=>({
    horizon:{value:new Color()},zenith:{value:new Color()},ground:{value:new Color()},
    glow:{value:new Color()},sunlight:{value:new Color()},
    sunDirection:{value:new Vector3()},twilight:{value:0},daylight:{value:0}
  }),[])
  uniforms.horizon.value.copy(palette.horizon)
  uniforms.zenith.value.copy(palette.zenith)
  uniforms.ground.value.copy(palette.ground)
  uniforms.glow.value.copy(palette.glow)
  uniforms.sunlight.value.copy(palette.sunlight)
  uniforms.sunDirection.value.fromArray(solar.direction)
  uniforms.twilight.value=atmosphere.twilight
  uniforms.daylight.value=atmosphere.daylight

  return <mesh renderOrder={-20} frustumCulled={false}>
    <sphereGeometry args={[260,20,12]}/>
    <shaderMaterial {...{vertexShader,fragmentShader,uniforms}} side={BackSide} depthWrite={false}/>
  </mesh>
}
