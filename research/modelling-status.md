# Modelling status

| Element | Status |
|---|---|
| Three Resource Square exterior | Four separately grouped floors, window bays, roof, entry, landscaping and surface parking. The Google overlay omits the modelled surroundings. |
| Harris Corners Three exterior | Five grouped storeys, central glazed entrance tower, window bays and roof based on the photographed elevations. |
| Site anchors | County address points. Overlay ground height is sampled at runtime near each site. Approximate translation, scale and orientation still need visual calibration with authorized live tiles. |
| Interiors | A reusable office shell with separate furnishing and structure groups, property-specific finish choices, wall and fixture collision boundaries, and a conceptual floor layout. Floor selection uses the documented building storey counts. |
| Stairs and lifts | Building-specific geometry and circulation documentation were insufficient. Floor selection is via the interface. |
| Model workflow | Blender was unavailable in the environment. The editable parametric script generates Blender-importable GLB files with batched materials. Simple geometry uses no external textures or asset codecs. |
| Geospatial licensing | Google imagery is loaded through supported APIs at runtime. Images and tile contents are neither exported nor used to reconstruct the physical assets. |
