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
uniform float dusk;
uniform float daylight;
float hash(vec3 p){
  return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);
}
float noise(vec3 p){
  vec3 a=floor(p), b=fract(p);
  b=b*b*(3.-2.*b);
  return mix(
    mix(mix(hash(a),hash(a+vec3(1,0,0)),b.x),mix(hash(a+vec3(0,1,0)),hash(a+vec3(1,1,0)),b.x),b.y),
    mix(mix(hash(a+vec3(0,0,1)),hash(a+vec3(1,0,1)),b.x),mix(hash(a+vec3(0,1,1)),hash(a+vec3(1,1,1)),b.x),b.y),b.z
  );
}
void main(){
  vec3 ray=normalize(direction);
  float elevation=smoothstep(-.035,.68,ray.y);
  float aboveHorizon=smoothstep(-.19,.015,ray.y);
  vec3 sky=mix(horizon,zenith,elevation);
  float facing=max(0.,dot(ray,sunDirection));
  float horizonBand=1.-smoothstep(.07,.55,ray.y);
  sky=mix(sky,glow,twilight*horizonBand*(.18+.44*pow(facing,4.)));
  vec3 cloudPoint=ray*vec3(8.,25.,8.)+vec3(2.,4.,1.);
  float clouds=smoothstep(.52,.72,noise(cloudPoint)*.7+noise(cloudPoint*2.1)*.3);
  float cloudBand=smoothstep(-.025,.095,ray.y)*(1.-smoothstep(.36,.74,ray.y));
  vec3 cloudTint=mix(vec3(.76,.86,1.),glow,max(dusk,1.-daylight)*.84);
  sky=mix(sky,cloudTint,clouds*cloudBand*(.22+.40*dusk));
  float halo=pow(facing,22.)*(.075+.36*twilight);
  float disk=smoothstep(.99966,.99995,facing)*step(-.025,sunDirection.y);
  sky+=sunlight*(halo+disk);
  sky=mix(ground,sky,aboveHorizon);
  gl_FragColor=vec4(sky,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export function scenePalette(atmosphere) {
  const {daylight,twilight,golden,dawn,dusk}=atmosphere
  // Dominant footage colours: saturated blue sky and a deep amber sunset.
  const zenith=new Color('#071848').lerp(new Color('#1759c7'),daylight).lerp(new Color('#ad4214'),dusk*.72)
  const horizon=new Color('#2c50a0').lerp(new Color('#77bcf3'),daylight).lerp(new Color('#ffc18b'),dawn).lerp(new Color('#ffad27'),dusk)
  const ground=new Color('#18284b').lerp(new Color('#768a9d'),daylight).lerp(new Color('#65301c'),dusk*.86)
  const glow=new Color('#497ce3').lerp(new Color('#ffc28d'),dawn).lerp(new Color('#ffbf45'),dusk)
  const sunlight=new Color('#fff1d6').lerp(new Color('#ffa454'),Math.max(golden*.75,dusk*.88))
  const windowLight=new Color('#9abfff').lerp(new Color('#d8ecff'),daylight)
    .lerp(new Color('#ffd5ae'),dawn*.42).lerp(new Color('#ffb171'),dusk*.89).lerp(new Color('#a4c9ff'),twilight*(1-dusk)*.35)
  return {zenith,horizon,ground,glow,sunlight,windowLight}
}

export default function Atmosphere({solar,atmosphere,palette}) {
  const uniforms=useMemo(()=>({
    horizon:{value:new Color()},zenith:{value:new Color()},ground:{value:new Color()},
    glow:{value:new Color()},sunlight:{value:new Color()},
    sunDirection:{value:new Vector3()},twilight:{value:0},dusk:{value:0},daylight:{value:0}
  }),[])
  uniforms.horizon.value.copy(palette.horizon)
  uniforms.zenith.value.copy(palette.zenith)
  uniforms.ground.value.copy(palette.ground)
  uniforms.glow.value.copy(palette.glow)
  uniforms.sunlight.value.copy(palette.sunlight)
  uniforms.sunDirection.value.fromArray(solar.direction)
  uniforms.twilight.value=atmosphere.twilight
  uniforms.dusk.value=atmosphere.dusk
  uniforms.daylight.value=atmosphere.daylight

  return <mesh renderOrder={-20} frustumCulled={false}>
    <sphereGeometry args={[260,20,12]}/>
    <shaderMaterial {...{vertexShader,fragmentShader,uniforms}} side={BackSide} depthWrite={false} toneMapped={false}/>
  </mesh>
}
