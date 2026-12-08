function validCatalog(data) {
  return Array.isArray(data?.properties) && data.properties.length>0 &&
    Array.isArray(data.facilities) && data.properties.every(item=>typeof item?.id==='string' &&
      typeof item.name==='string' && Number.isFinite(item.lat) && Number.isFinite(item.lng) &&
      (item.mapOnly===true || Number.isInteger(item.floorCount) && item.floorCount>0) && typeof item.timezone==='string')
}

export function mergeCatalog(catalog, bundled) {
  // Older remote snapshots can still contain the retired Harris Corners property.
  const isActive = item => (item.propertyId ?? item.id)!=='harris-corners-three'
  const properties=catalog.properties.filter(isActive)
  if (!properties.length) return bundled
  const remoteIds=new Set(properties.map(property=>property.id))
  for (const property of bundled.properties) {
    if (isActive(property) && !remoteIds.has(property.id)) properties.push(property)
  }
  const bundledListings=new Map(bundled.listings?.map(listing=>[listing.id,listing]))
  const listings=catalog.listings?.length ? catalog.listings.filter(isActive).map(listing=>{
    const local=bundledListings.get(listing.id)
    if (!local?.propertyId) return listing
    return {...listing,propertyId:listing.propertyId ?? local.propertyId}
  }) : bundled.listings
  const bundledProperties = new Map(bundled.properties.map(property=>[property.id,property]))
  return {
    ...catalog,
    properties:properties.map(property=>{
      const defaults=bundledProperties.get(property.id)
      if (property.mapOnly && defaults?.exterior) return defaults
      return {
        ...property,
        amenities:property.amenities ?? defaults?.amenities,
        amenityTargets:defaults?.amenityTargets || property.amenityTargets
          ? {...defaults?.amenityTargets,...property.amenityTargets}
          : undefined
      }
    }),
    listings,
    listingSnapshot:catalog.listingSnapshot || bundled.listingSnapshot
  }
}

export async function loadCatalog(signal) {
  const bundledResponse=await fetch('/data/properties.json',{signal})
  if(!bundledResponse.ok) throw new Error('Portfolio unavailable')
  const bundled=await bundledResponse.json()
  if(!validCatalog(bundled)) throw new Error('Invalid portfolio')

  const url=import.meta.env.VITE_SUPABASE_URL?.trim()
  const key=import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()
  if (url && key) {
    try {
      const timeout=AbortSignal.timeout(6000)
      const response=await fetch(new URL('/rest/v1/property_catalog?select=payload&id=eq.portfolio',url),{
        headers:{apikey:key},signal:AbortSignal.any([signal,timeout])
      })
      if(response.ok){
        const records=await response.json()
        if(validCatalog(records?.[0]?.payload)) return mergeCatalog(records[0].payload,bundled)
      }
    } catch(error) {
      if(signal.aborted) throw error
    }
  }
  return bundled
}
