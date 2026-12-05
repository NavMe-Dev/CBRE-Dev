import assert from 'node:assert/strict'
import test from 'node:test'
import {dayEvents,solarTime,timeLabel,timelineStart,wrapMinute} from '../src/solar.js'
import {atmosphereFor} from '../src/three/atmosphere.js'
import {distanceKm} from '../src/geospatial/math.js'

const charlotte = {lat:35.33692818,lng:-80.76713113,timezone:'America/New_York',heading:0}

test('Charlotte solar simulation applies the local seasonal UTC offset', () => {
  assert.equal(solarTime('2026-12-04',720,charlotte).instant.toISOString(),'2026-12-04T17:00:00.000Z')
  assert.equal(solarTime('2026-06-04',720,charlotte).instant.toISOString(),'2026-06-04T16:00:00.000Z')
})

test('winter noon points south above the horizon and night disables direct light', () => {
  const noon = solarTime('2026-12-04',720,charlotte)
  const night = solarTime('2026-12-04',1320,charlotte)
  assert(noon.altitude > .5 && noon.altitude < .65)
  assert(noon.direction[1] > .5 && noon.direction[2] > .7)
  assert(night.altitude < 0)
  assert.equal(night.strength,0)
  assert.equal(timeLabel(1320),'10:00 PM')
})

test('morning and afternoon produce different east-west light directions', () => {
  assert(solarTime('2026-06-04',540,charlotte).direction[0] > 0)
  assert(solarTime('2026-06-04',960,charlotte).direction[0] < 0)
})

test('address-based radius filtering uses geodesic straight-line distances', () => {
  assert.equal(distanceKm(charlotte,charlotte),0)
  const jwClay = {lat:35.3103761,lng:-80.74512921}
  assert(distanceKm(charlotte,jwClay)>3.4 && distanceKm(charlotte,jwClay)<3.8)
})

test('sunrise and sunset shortcuts use the property time zone and selected date', () => {
  const winter = dayEvents('2026-12-04',charlotte)
  const summer = dayEvents('2026-06-04',charlotte)
  assert(winter.sunrise > 420 && winter.sunrise < 450)
  assert(winter.sunset > 1010 && winter.sunset < 1050)
  assert(summer.sunrise < winter.sunrise)
  assert(summer.sunset > winter.sunset)
})

test('dawn and dusk keep warm direct light and dusk gives way to practical lighting', () => {
  const date = '2026-06-04'
  const {sunrise,sunset} = dayEvents(date,charlotte)
  const dawn = atmosphereFor(solarTime(date,sunrise+25,charlotte))
  const dusk = atmosphereFor(solarTime(date,sunset-25,charlotte))
  const noon = atmosphereFor(solarTime(date,720,charlotte))
  const night = atmosphereFor(solarTime(date,30,charlotte))
  assert.equal(dawn.evening,false)
  assert.equal(atmosphereFor(solarTime(date,sunrise,charlotte)).dusk,0)
  assert(atmosphereFor(solarTime(date,sunset,charlotte)).dusk>.8)
  assert.equal(dusk.evening,true)
  assert(dawn.golden > noon.golden)
  assert(dusk.golden > noon.golden)
  assert(noon.direct > dusk.direct)
  assert(night.furnitureLighting > noon.furnitureLighting)
  assert.equal(night.direct,0)
})

test('the timeline runs from pre-dawn through the following pre-dawn', () => {
  const date='2026-12-04'
  const {sunrise,sunset}=dayEvents(date,charlotte)
  const start=timelineStart({sunrise})
  assert(start<sunrise && sunrise<sunset)
  assert(solarTime(date,start,charlotte).altitude<-.1)
  assert.equal(wrapMinute(start+1440),start)
  assert.equal(wrapMinute(sunset-start),sunset-start)
})

test('the 6:22 a.m. starting scene reads as dawn without night stars', () => {
  const date='2026-12-05'
  const {sunrise}=dayEvents(date,charlotte)
  const start=timelineStart({sunrise})
  const earlyMorning=solarTime(date,start,charlotte)
  const dawn=atmosphereFor(earlyMorning)
  const night=solarTime(date,60,charlotte)

  assert.equal(start,382)
  assert(dawn.dawn>.08)
  assert(earlyMorning.altitude>=-.21)
  assert(night.altitude<-.21)
})
