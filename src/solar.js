import {getMoonPosition,getPosition,getTimes} from 'suncalc'
import {radians} from './geospatial/math.js'

const formatters = new Map()

export function localDate(zone, instant = new Date()) {
  if (!formatters.has(zone)) {
    formatters.set(zone, new Intl.DateTimeFormat('en-CA', {
      timeZone:zone, year:'numeric', month:'2-digit', day:'2-digit',
      hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23'
    }))
  }
  return Object.fromEntries(formatters.get(zone).formatToParts(instant).map(({type,value}) => [type,value]))
}

export function solarTime(date, minute, property) {
  const wall = Date.parse(`${date}T00:00:00Z`) + minute * 60000
  let utc = wall
  for (let i = 0; i < 3; i++) {
    const p = localDate(property.timezone, new Date(utc))
    const displayed = Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`)
    utc += wall - displayed
  }
  const instant = new Date(utc)
  const position = getPosition(instant, property.lat, property.lng)
  const altitude = radians(position.altitude)
  const bearing = radians(position.azimuth - (property.heading ?? 0))
  const horizontal = Math.cos(altitude)
  const moon = getMoonPosition(instant,property.lat,property.lng)
  const moonBearing = radians(moon.azimuth-(property.heading ?? 0))
  const moonAltitude = radians(moon.altitude)
  return {
    instant, altitude, evening:position.azimuth>=180,
    moonDirection:[Math.sin(moonBearing)*Math.cos(moonAltitude),Math.sin(moonAltitude),-Math.cos(moonBearing)*Math.cos(moonAltitude)],
    moonStrength:Math.max(0,Math.sin(moonAltitude)),
    direction:[Math.sin(bearing)*horizontal,Math.sin(altitude),-Math.cos(bearing)*horizontal],
    daylight:Math.max(0, Math.min(1, (altitude + .115) / .53)),
    strength:Math.max(0, Math.sin(altitude)),
  }
}

export function dayEvents(date,property) {
  const noon=solarTime(date,720,property).instant
  const offset=(Date.parse(`${date}T12:00:00Z`)-noon.getTime())/60000
  const {sunrise,sunset}=getTimes(noon,property.lat,property.lng,0,offset)
  function minute(instant) {
    if (!instant || !Number.isFinite(instant.getTime())) return null
    const local=localDate(property.timezone,instant)
    return Number(local.hour)*60+Number(local.minute)
  }
  return {sunrise:minute(sunrise),sunset:minute(sunset)}
}

export const wrapMinute = minute => ((minute % 1440)+1440)%1440

export function timelineStart({sunrise}) {
  return sunrise==null ? 0 : sunrise-55
}

export function timeLabel(minute) {
  const hour = Math.floor(minute / 60)
  return `${String(hour % 12 || 12).padStart(2,'0')}:${String(minute % 60).padStart(2,'0')} ${hour < 12 ? 'AM' : 'PM'}`
}
