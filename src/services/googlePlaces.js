import {googleKey} from '../geospatial/settings'

export const placeTypes = {
  restaurant:['Restaurants','🍴'],hospital:['Hospitals','✚'],school:['Schools','▤'],
  university:['Colleges and universities','◆'],airport:['Airports','✈'],shopping_mall:['Shopping malls','▣'],
  supermarket:['Supermarkets','◈'],hotel:['Hotels','▥'],park:['Parks','♧'],gym:['Gyms','✦'],
  subway_station:['Metro stations','Ⓜ'],bus_stop:['Bus stops','▰'],train_station:['Railway stations','▦'],
  amusement_center:['Entertainment centres','★'],
}

let loader
export function loadGoogleMaps() {
  if (window.google?.maps?.importLibrary) return Promise.resolve(window.google.maps)
  if (loader) return loader
  loader=new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    const callback='cbreGoogleMapsReady'
    const url=new URL('https://maps.googleapis.com/maps/api/js')
    url.search=new URLSearchParams({key:googleKey,loading:'async',callback,v:'weekly'})
    const fail=()=>{
      clearTimeout(timer)
      script.remove()
      delete window[callback]
      loader=undefined
      reject(new Error('Google Maps could not load'))
    }
    const timer=setTimeout(fail,15000)
    window[callback]=()=>{
      clearTimeout(timer)
      delete window[callback]
      resolve(window.google.maps)
    }
    script.async=true
    script.src=url.href
    script.onerror=fail
    document.head.append(script)
  })
  return loader
}

export async function searchNearby(Place,property,type,radius) {
  const {places}=await Place.searchNearby({
    fields:['id','displayName','formattedAddress','location','rating','regularOpeningHours','googleMapsURI','attributions'],
    locationRestriction:{center:{lat:property.lat,lng:property.lng},radius:radius*1000},
    includedPrimaryTypes:[type],rankPreference:'DISTANCE',maxResultCount:16,
  })
  return places.filter(place=>place.location).map(place=>({
    id:place.id,name:place.displayName,address:place.formattedAddress,lat:place.location.lat(),lng:place.location.lng(),
    rating:place.rating,hours:place.regularOpeningHours?.weekdayDescriptions,link:place.googleMapsURI,
    attributions:place.attributions ?? []
  }))
}
