# Modelling status

| Element | Status |
|---|---|
| Three Resource Square exterior | Four separately grouped floors, window bays, roof, entry, landscaping and surface parking. The Google overlay omits the modelled surroundings. |
| Harris Corners Three exterior | Five grouped storeys, central glazed entrance tower, window bays and roof based on the photographed elevations. |
| Site anchors | County address points. The GLBs sit on Cesium’s flat WGS84 ellipsoid at the county address points. Overlay headings and horizontal scales were adjusted against Esri aerial imagery. Footprints, entry orientations and heights remain approximate. |
| Interiors | A reusable office shell with separate furnishing and structure groups, property-specific finish choices, wall and fixture collision boundaries, and a conceptual floor layout. Floor selection uses the documented building storey counts. |
| Stairs and lifts | Building-specific geometry and circulation documentation were insufficient. Floor selection is via the interface. |
| Model workflow | Blender was unavailable in the environment. The editable parametric script generates Blender-importable GLB files with batched materials. Simple geometry uses no external textures or asset codecs. |
| Geospatial licensing | Esri World Imagery is loaded through the ArcGIS MapServer service at runtime. Source imagery stays in the map layer and Cesium displays the service attribution. |
