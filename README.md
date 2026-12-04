# CBRE Immersive Property Explorer

A MetaDigi Labs demonstration of two Charlotte office properties. The executive introduction links to John Christenbury’s verified CBRE profile. The explorer uses JavaScript, React, Vite, Tailwind CSS, CesiumJS, React Three Fiber, Three.js, Drei, GSAP and SunCalc.

## Run locally

```sh
npm ci
npm run dev
```

The default local URL is http://127.0.0.1:5173/. Vite serves the original Three Resource Square photo, amenity and enquiry experience at `/?view=details`.

## Esri map and models

The globe and the flat neighbourhood view use Esri World Imagery through Cesium’s ArcGIS MapServer imagery provider. The current public imagery endpoint requires no browser key. Cesium displays the service attribution. The model overlays use county address-point coordinates, approximate headings, and a flat WGS84 ellipsoid ground surface. The base imagery retains its captured lighting. Time changes still drive the scene clock and the dedicated exterior and interior lighting.

Visitors can select a building or its map label, then explore the property and interior. The flat neighbourhood map shows an adjustable radius and sourced facility markers. If the imagery service cannot load, the globe can still show the georeferenced models. If WebGL cannot start, the explorer offers the separate exterior viewer.

## Source and verification

```sh
npm test
npm run model
npm run build
```

`public/data/properties.json` is loaded at runtime. To add a property, add its verified record and referenced assets, including a separate building-only overlay if the exterior model includes surroundings, and publish those static files. Client code changes are unnecessary. Coordinates use county address points. Exterior models have estimated headings and dimensions, and the walkable interior is a reusable conceptual office with no surveyed geometry.

- [Executive research](research/john-christenbury.md)
- [Property inventory](research/property-inventory.md)
- [Geospatial and property sources](research/property-sources.md)
- [Architectural references](research/architectural-references.md)
- [Modelling status](research/modelling-status.md)

## Optional Google and Supabase configuration

Copy `.env.example` to `.env.local` and restart Vite or rebuild for hosting. The bundled inventory and Esri imagery work with the variables unset.

- `VITE_GOOGLE_MAPS_API_KEY` is a referrer-restricted browser key. Enable billing and **Map Tiles API** for the photorealistic globe. Enable **Maps JavaScript API** and **Places API (New)** for nearby places. The imagery retains its captured sunlight. Custom architecture and local scenes respond to the simulation.
- `VITE_GOOGLE_MAPS_MAP_ID` enables the separate Google map under **Neighbourhood → Google Places**, where Google Places data and provider attribution are displayed.
- `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` select the optional Supabase Data API catalog. Use a publishable or legacy anon key. The integration reads `public.property_catalog` with an `id` value of `portfolio` and a `payload` JSONB column containing the same shape as `public/data/properties.json`. Enable row-level security and grant browser roles read-only access to the intended catalog row. Unavailable or invalid remote data falls back to the bundled catalog.

The landing portrait is a transparent edit of the design reference supplied with the brief. It is separate from CBRE’s official profile image. Floor plans and geometry remain conceptual where building drawings were unavailable. Documented historical suite-plan links remain in the property panel.
