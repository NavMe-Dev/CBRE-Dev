# CBRE Immersive Property Explorer

A MetaDigi Labs demonstration of two Charlotte office properties. The executive introduction links to John Christenbury’s verified CBRE profile. The explorer uses JavaScript, React, Vite, Tailwind CSS, CesiumJS, React Three Fiber, Three.js, Drei, GSAP and SunCalc.

## Run locally

```sh
npm ci
npm run dev
```

The default local URL is http://127.0.0.1:5173/. Vite serves the original Three Resource Square photo, amenity and enquiry experience at `/?view=details`.

## Google Maps Platform configuration

1. In a billing-enabled Google Cloud project, enable **Map Tiles API** and **Maps JavaScript API**.
2. Create a browser key with **website restrictions** for the exact preview and deployed origins, such as `http://127.0.0.1:5173/*`. Restrict API access to those two APIs.
3. Copy `.env.example` to `.env.local`, set `VITE_GOOGLE_MAPS_API_KEY`, and restart Vite. For static hosting, make the same value available at build time and redeploy the freshly built `dist/`. The key is public client configuration. Keep private credentials out of the client.
4. Open the Globe, verify Google and third-party tile attribution, and check that both site labels and model overlays appear. Verify the ground-height samples and conceptual alignment on both properties. Open Neighbourhood and verify the radius and facilities render over the flat Google road map.

With no key or with unavailable Google services, the UI shows a Google satellite or road-map embed. The local exterior models, interiors, facility calculations and walkthrough controls remain available. Google tile imagery retains its captured lighting. The selected time drives Cesium’s scene clock and recalculates the sun, sky, shadow-casting light and indoor fixtures in the local 3D scenes.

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
