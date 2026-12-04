function validCatalog(data) {
  return Array.isArray(data?.properties) && data.properties.length>0 &&
    Array.isArray(data.facilities) && data.properties.every(item=>typeof item?.id==='string' &&
      typeof item.name==='string' && Number.isFinite(item.lat) && Number.isFinite(item.lng) &&
      Number.isInteger(item.floorCount) && item.floorCount>0 && typeof item.timezone==='string')
}

export async function loadCatalog(signal) {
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
        if(validCatalog(records?.[0]?.payload)) return records[0].payload
      }
    } catch(error) {
      if(signal.aborted) throw error
    }
  }
  const response=await fetch('/data/properties.json',{signal})
  if(!response.ok) throw new Error('Portfolio unavailable')
  const data=await response.json()
  if(!validCatalog(data)) throw new Error('Invalid portfolio')
  return data
}
