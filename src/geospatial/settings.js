// Maps Platform browser keys are intentionally visible to the browser and secured by referrer and API restrictions.
export const mapsKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim()
export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
