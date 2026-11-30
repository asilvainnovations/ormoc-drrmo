# ADR-049: GeoRaM intelligence and service-delivery overlays

- Status: Proposed
- Date: 30 November 2026
- Scope: EOC geospatial intelligence and rapid mapping

## Context

MODE already provides the City Geo-COP (MapLibre/PMTiles), 85 OCHA COD-AB barangay polygons keyed by PSGC, georeferenced image overlays for hazards, slope, topography and poblacion zoning, DDRiVE reference tables, CSWD district assignments, Geo-COP points/layers and an evacuation-centre inventory. The separate QGIS-MODE Git repository is a fork of the upstream QGIS desktop GIS source; it is not a ready-to-consume Ormoc GIS API or a collection of validated City layers.

The supplied GeoJSON contains six Independent Component City features and does not contain Ormoc barangays. The two supplied QGIS elevation/settlement map images are cartographic images, not editable GIS layers. Neither source can be used to calculate Ormoc-specific exposure or service catchments.

## Decision

1. Add an EOC GeoRaM page that connects existing local datasets and provides views for hazard exposure, CSWD service-district coverage, evacuation-centre inventory and zoning/terrain references.
2. Retain the OCHA 85-barangay polygon GeoJSON as operational barangay geometry and PSGC as the spatial join key.
3. Keep CSWD districts independent from CDRRMO operational/hazard-response clusters. Do not overwrite or reinterpret `barangays.cluster_id`.
4. Read existing DDRiVE, barangay reports, Geo-COP point/layer and evacuation-centre tables from Dexie; no new parallel tables are introduced.
5. Display City-listed evacuation centres with their actual inventory verification state. `field_verified` confirms inventory details were checked; it is not a safety or structural certification. Open areas are candidate survey leads, not designated centres.
6. Keep hazard, slope, topography and zoning image overlays with existing source, custodian, issue date, scale and fit-accuracy metadata. Zoning coverage is limited to the mapped poblacion.
7. Do not georeference the two supplied QGIS map images by visual estimate. Keep them as visual references until original geospatial data or a documented control-point fit is available.
8. Provide source and validation-state messaging. Missing data remain unknown/not assessed; no auto-evacuation trigger, warning, routing result or suitability rating is created.

## Future extension gates

- Road travel-time catchments require City-validated road centrelines, bridge/road condition, access restrictions, speed assumptions and travel modes.
- CSWD/CDRRMO Service Delivery Network analysis requires validated health, social welfare, evacuation, logistics, water, communications and other service facility locations, with agreed service areas and service standards.
- Hazard/zoning suitability intersections require original CPDO/MGB/PHIVOLCS vector/raster sources, current zoning ordinance, CRS/provenance, quality checks and custodian approval. Digitised derivatives must be labelled as derived and independently validated.
- Evacuation capacity must be derived from verified usable area, structural and hazard review, WASH/accessibility and City-endorsed standards; missing fields must not be estimated.

## Consequences

- GeoRaM composes existing functionality without replacing the working Geo-COP or Hazard Maps tools.
- No database migration or third-party geospatial service is required for the first increment.
- Advanced routing and suitability are visible data gaps, not simulated capabilities.
