// Meter-scale variation keeps surface detail consistent across both interior models.
const finishes = {
  ceiling:{color:'#efefed',roughness:.92,grain:[18,18,18],amount:.02},
  trim:{color:'#2a2b2c',roughness:.52,grain:[24,24,24],amount:.045},
  plaster:{color:'#e9e6df',roughness:.84,grain:[23,23,23],amount:.035},
  concrete:{color:'#a29e94',roughness:.86,grain:[38,38,38],amount:.14},
  carpet:{color:'#858b86',roughness:.95,grain:[58,58,58],amount:.16},
  tile:{color:'#c9c1b2',roughness:.64,grain:[28,28,28],amount:.085},
  oak:{color:'#c5a783',roughness:.54,grain:[42,8,6],amount:.20},
  fabric:{color:'#546664',roughness:.93,grain:[84,84,84],amount:.13},
}

export function officeFinish(name) {
  const key = {desk:'oak',textile:'fabric',rug:'carpet',dark:'trim'}[name] ?? name
  return finishes[key]
}

export function applyOfficeFinish(material,finish) {
  material.color.set(finish.color)
  material.roughness = finish.roughness
  material.onBeforeCompile = shader => {
    shader.uniforms.finishGrain = {value:finish.grain}
    shader.uniforms.finishAmount = {value:finish.amount}
    shader.vertexShader = `varying vec3 finishPosition;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec4 finishVertex = vec4(position,1.0);
      #ifdef USE_INSTANCING
        finishVertex = instanceMatrix * finishVertex;
      #endif
      finishPosition = (modelMatrix * finishVertex).xyz;
    `)
    shader.fragmentShader = `
      varying vec3 finishPosition;
      uniform vec3 finishGrain;
      uniform float finishAmount;
      float finishNoise(vec3 p) {
        return fract(sin(dot(p,vec3(12.9898,78.233,39.425))) * 43758.5453);
      }
      ${shader.fragmentShader}
    `.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 finishSample = finishPosition*finishGrain;
      float pixelWidth = length(fwidth(finishSample));
      float grain = (finishNoise(floor(finishSample))-.5)*(1.0-smoothstep(.6,2.0,pixelWidth));
      float detail = finishNoise(floor(finishSample*.19))-.5;
      diffuseColor.rgb *= 1.0 + mix(grain,detail,.45)*finishAmount;
    `)
  }
}
