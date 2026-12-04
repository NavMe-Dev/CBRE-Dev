export const radians = degrees => degrees * Math.PI / 180

export function distanceKm(from, to) {
  const lat = radians(to.lat - from.lat)
  const lng = radians(to.lng - from.lng)
  const haversine = Math.sin(lat / 2) ** 2
    + Math.cos(radians(from.lat)) * Math.cos(radians(to.lat)) * Math.sin(lng / 2) ** 2
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(haversine)))
}

export const mapsLink = address => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
export const directionsLink = (from, to) => `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(from)}&destination=${encodeURIComponent(to)}`
