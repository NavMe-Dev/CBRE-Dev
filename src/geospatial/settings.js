export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
export const googleKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim()
export const googleMapId = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID?.trim()
