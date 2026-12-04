// Blend the reference palette using the property’s astronomical sun position.
function smooth(from,to,value) {
  const t=Math.min(1,Math.max(0,(value-from)/(to-from)))
  return t*t*(3-2*t)
}

export function atmosphereFor(solar) {
  const elevation=solar.altitude
  const daylight=smooth(-.115,.35,elevation)
  const twilight=smooth(-.19,-.025,elevation)*(1-smooth(.035,.32,elevation))
  const golden=smooth(-.028,.065,elevation)*(1-smooth(.105,.39,elevation))
  return {
    daylight,twilight,golden,
    dawn:solar.evening ? 0 : twilight*.7,
    dusk:solar.evening ? Math.min(1,twilight+golden*.27) : 0,
    evening:solar.evening,
    direct:Math.max(0,Math.sin(elevation))*3.35,
    windowBounce:.75+daylight*18+golden*9+twilight*13,
    furnitureLighting:6.5+(1-daylight)*23,
    moonlight:(1-daylight)*solar.moonStrength*.48
  }
}
