# ADR-049: EOC Geospatial Rapid Mapping (GeoRaM) and Service Delivery Network (SDN) Intelligence

## Purpose
Develop a GeoRaM and SDN Intelligence module within the Emergency Operations Center (EOC) feature that integrates existing MODE geospatial assets and service-delivery datasets to support operational awareness, hazard intelligence, and emergency planning.

GeoRaM shall function as an analytical and visualization layer built upon validated local datasets. It must not introduce speculative geospatial analytics, inferred risk ratings, or unvalidated service-area modelling.

- Status: Accepted
- Date: 1 December 2026
- Accepted: 2 December 2026 (engagement lead / City direction — live MapLibre canvas, controlled flood-count seed path, planning worksheet only; service-area modelling and invented capacity remain excluded)

## Context

MODE already provides:

City Geo-COP powered by MapLibre and PMTiles
OCHA COD-AB operational barangay boundaries (85 barangays) keyed by PSGC
Georeferenced hazard overlays
Slope overlays
Topographic overlays
Poblacion zoning overlays
DDRiVE reference datasets
CSWD/CDRRMO district service delivery assignments
Geo-COP operational points and layers
Evacuation-centre inventory datasets

The separate QGIS-MODE repository is a fork of the upstream QGIS Desktop GIS source code. It is not:

An Ormoc GIS API
An authoritative local geospatial database
A repository of validated City GIS layers

The supplied GeoJSON contains six Independent Component City polygons and does not include Ormoc barangay geometries.

The supplied QGIS elevation and settlement maps are cartographic image products only and are not editable GIS layers, vector datasets, or authoritative analytical surfaces.

Neither source may be used to generate Ormoc-specific exposure estimates, service catchments, routing outputs, or suitability analyses.

Scope: EOC Geospatial Risk Assessment & Mapping Intelligence

## Functional Requirements
1. EOC GeoRaM Workspace

Create a dedicated GeoRaM page within the EOC module that consolidates existing operational geospatial resources and provides:

Hazard exposure visualization
Barangay-level situational awareness
CSWD/CDRRMO service-delivery network views
Evacuation-centre inventory views
Terrain-reference visualizations
Zoning-reference visualizations
Overlay comparison tools
Source and validation status indicators

GeoRaM complements, but does not replace:

Geo-COP
Hazard Maps
Existing operational mapping tools

2. Barangay Geometry Authority

Retain the OCHA 85-barangay polygon GeoJSON as the operational barangay boundary dataset.

Requirements:

PSGC remains the authoritative spatial join key.
No replacement boundary dataset shall be introduced.
No geometry simplification, redrawing, or automated boundary creation shall occur.
3. Service Delivery Network Representation

CSWD service districts and CDRRMO operational response clusters shall be treated as a unified service-delivery framework.

The system shall:

Display district assignments as service catchments
Display evacuation site and open areas
Support visualization of service relationships.

If possible, the system may :

Generate service catchments.
Calculate coverage scores.
Produce accessibility metrics.
Simulate service performance.

Such analyses require validated facility inventories, agreed service standards, operational assumptions, and custodian approval.

4. Existing Data Reuse Only

Read operational data directly from existing Dexie datasets, including:

DDRiVE tables
Barangay reporting datasets
Geo-COP layers
Geo-COP points
Evacuation-centre inventories

Requirements:

No duplicate repositories.
No shadow datasets.
No parallel storage structures.
No database migration.

GeoRaM serves as a composition layer only.

5. Evacuation Centre Intelligence

Display all City-listed evacuation centres together with their inventory verification status.

Definitions:

field_verified

Indicates that inventory information has been reviewed or validated.

It does not indicate:

Structural integrity
Safety certification
Hazard suitability
Occupancy approval
Regulatory compliance
Open Areas

Open areas shall be displayed as:

Candidate survey locations
Potential assessment targets

Open areas shall not be represented as:

Official evacuation centres
Approved evacuation facilities
Safe assembly areas

Unless formally designated by the City.

6. Hazard, Terrain and Zoning References

Maintain existing image overlays for:

Hazard mapping
Slope classification
Topography
Poblacion zoning

Each overlay must display available metadata, including:

Source agency
Data custodian
Publication date
Issue date
Scale
Coverage
Accuracy limitations
Fit-quality indicators

The zoning overlay shall clearly indicate that coverage is limited to mapped poblacion areas.

7. Georeferencing Controls

The supplied QGIS elevation and settlement map images must remain reference images only.

The system shall not:

Georeference by visual approximation.
Stretch imagery to fit local boundaries.
Generate analytical layers from images.
Extract coordinates through estimation.

These images may only become operational layers when:

Original geospatial datasets are obtained; or
A documented and validated control-point workflow is completed.
8. Transparency and Validation Messaging

Every GeoRaM view shall clearly communicate:

Data source
Validation status
Custodian
Currency
Known limitations

Rules:

Missing data remains "Unknown" or "Not Assessed."
Validation status must never be implied.
Confidence levels must never be fabricated.

The system shall not generate:

Automatic evacuation triggers
Warning levels
Risk scores
Routing recommendations
Suitability ratings

Without validated methodologies and official approval.

9. Travel-Time and Accessibility Analysis

Road-based catchment analysis shall be disabled unless all required inputs are available and approved.

Minimum prerequisites include:

Validated road centerlines
Current bridge status
Current road-condition information
Access restrictions
Travel-mode assumptions
Approved travel-speed models

Until these prerequisites exist, GeoRaM shall identify this capability as a data gap.

10. Hazard and Zoning Suitability Analysis

Hazard, zoning, and land-suitability intersections shall only be enabled when authoritative datasets are available, including:

CPDO datasets (
MGB datasets
PHIVOLCS datasets
Current zoning ordinances
CRS definitions
Provenance records
Quality assurance documentation
Custodian approval

Any derived or digitized layer must:

Be labeled as "Derived Data."
Include derivation methodology.
Undergo independent validation prior to operational use.
11. Evacuation Capacity Assessment

Evacuation-capacity calculations shall only use verified fields.

Capacity estimation requires:

Usable floor area verification
Structural review
Hazard review
WASH assessment
Accessibility assessment
City-approved occupancy standards

The system shall never estimate missing values.

When required fields are unavailable, capacity shall be displayed as:

"Unknown - Verification Required."

## Data Governance Principles
Authoritative local datasets take precedence over external references.
All outputs must remain traceable to their source datasets.
Unknown data must remain unknown.
Verification status is not safety certification.
Derived products must be clearly identified.
GeoRaM supports decision-making but does not automate decisions.
First Increment Deliverables

## Included
GeoRaM EOC workspace
Hazard exposure views
Barangay overlays
CSWD/CDRRMO network views
Evacuation-centre inventory views
Terrain and zoning references
Metadata and validation indicators
Existing Dexie dataset integration
Geo-COP interoperability
Explicitly Excluded
New databases
Data migration
Third-party GIS services
AI-generated risk ratings
Service-area modelling
Travel-time modelling
Suitability analysis
Automated warnings
Automated evacuation recommendations
Simulated analytics

## Success Criteria

The GeoRaM module is successful when it:

Reuses existing validated MODE geospatial assets.
Provides a unified operational geospatial intelligence workspace.
Preserves source attribution and validation status.
Avoids speculative analytics and inferred outputs.
Clearly exposes data gaps and validation limitations.
Requires no external GIS services, database migrations, or new geospatial infrastructure for Phase 1.

## Guiding Principle: 
GeoRaM is an operational intelligence and visualization layer built on validated local datasets. It reveals information, evidence, provenance, and gaps, but does not invent, estimate, simulate, or certify what the data does not explicitly support.

## Acceptance decisions (2 December 2026)

1. **Live MapLibre canvas** inside GeoRaM is in scope. It reuses the City PMTiles basemap, OCHA 85-barangay polygons and existing hazard/context overlay catalogues (ADR-015 / ADR-028). GeoRaM remains a composition layer; it does not replace Geo-COP or MapPage.
2. **CSWD district view** stays an assignment crosswalk only. No service-area catchments, coverage scores, travel-time or accessibility surfaces until CPDO/CSWD/CDRRMO issue approved standards and facility inventories.
3. **Evacuation capacity.** Official capacity continues to display “Unknown – Verification Required” when required fields are missing. A local **Planning Worksheet** may apply the Sphere Handbook 2018 reference of **3.5 m² covered living space per person** (warm climate, excluding cooking/WASH) as a what-if only. The worksheet never writes to the capacity column, never feeds the EOC board or SitRep, and is labelled non-authoritative.
4. **Flood-prone counts.** Controlled seed of validated GeoAnalyticsPH-style reports is permitted only with explicit base year and source tags; missing values stay blank / “Not assessed”. No zero-fill.
5. **Additional City PMTiles overlay** may be registered when provenance (custodian, date, CRS, fit) is recorded. Not a replacement of the operational basemap without a separate basemap ADR update.
6. Explicit exclusions of ADR-049 (service-area modelling, travel-time, suitability, AI risk ratings, automated warnings/evacuation recommendations) remain in force.
