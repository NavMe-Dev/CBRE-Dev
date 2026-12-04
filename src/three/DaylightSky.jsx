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
uniform vec3 sunlight;
uniform vec3 sunDirection;
uniform float twilight;
uniform float daylight;
void main(){
  vec3 ray=normalize(direction);
  float elevation=smoothstep(-.025,.69,ray.y);
  vec3 sky=mix(horizon,zenith,elevation);
  float facing=max(0.,dot(ray,sunDirection));
  float halo=pow(facing,13.)*(.12+.68*twilight);
  float disk=smoothstep(.99973,.99986,facing)*step(-.045,sunDirection.y);
  sky+=sunlight*(halo+disk*(1.1+daylight));
  gl_FragColor=vec4(sky,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export function scenePalette(atmosphere) {
  const {daylight,twilight,golden,evening}=atmosphere
  const zenith=new Color('#10203c').lerp(new Color('#7aa2c2'),daylight)
  const horizon=new Color('#233653').lerp(new Color('#ccdae4'),daylight)
    .lerp(new Color(evening?'#e99260':'#d6a5b1'),twilight*.87)
  const sunlight=new Color('#fff2dc').lerp(new Color(evening?'#ff9551':'#ffc096'),Math.max(golden,twilight*.72))
  const windowLight=new Color('#aebef3').lerp(new Color('#dfedfa'),daylight)
    .lerp(new Color(evening?'#ffb47c':'#b7c9fa'),Math.max(golden,twilight*.75))
  return {zenith,horizon,sunlight,windowLight}
}

export default function Atmosphere({solar,atmosphere,palette}) {
  const uniforms=useMemo(()=>({
    horizon:{value:new Color()},zenith:{value:new Color()},sunlight:{value:new Color()},
    sunDirection:{value:new Vector3()},twilight:{value:0},daylight:{value:0}
  }),[])
  uniforms.horizon.value.copy(palette.horizon)
  uniforms.zenith.value.copy(palette.zenith)
  uniforms.sunlight.value.copy(palette.sunlight)
  uniforms.sunDirection.value.fromArray(solar.direction)
  uniforms.twilight.value=atmosphere.twilight
  uniforms.daylight.value=atmosphere.daylight

  return <mesh renderOrder={-20} frustumCulled={false}>
    <sphereGeometry args={[260,20,12]}/>
    <shaderMaterial {...{vertexShader,fragmentShader,uniforms}} side={BackSide} depthWrite={false}/>
  </mesh>
}
