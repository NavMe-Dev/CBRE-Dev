import assert from 'node:assert/strict'
import test from 'node:test'
import {dayEvents,solarTime,timeLabel} from '../src/solar.js'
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
