# Geographic data

`world.geojson` is a reduced-property copy of Natural Earth's 1:50m country
boundaries, downloaded from the project's maintained repository:
https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_admin_0_countries.geojson

Natural Earth geographic data is public domain:
https://www.naturalearthdata.com/about/terms-of-use/

Run `node scripts/prepare-map.mjs <downloaded-source.geojson>` to reproduce it.
Only names, country codes, and geometry are kept. It contains no travel records.

## Japanese city-area overlays

`japan-areas/` is a generalised, chunked copy of geoBoundaries gbOpen JPN ADM2,
representing 2017 municipal boundaries from OpenStreetMap / Wambacher. The
pinned source URL, upstream hash, modifications and license references are
recorded in `japan-areas/source.json`. This is an overview illustration, not a
survey or a claim about current legal boundaries.

geoBoundaries is provided under CC BY 4.0:
https://www.geoboundaries.org/
https://creativecommons.org/licenses/by/4.0/
Its upstream metadata reports CC BY-SA 2.0; OpenStreetMap also specifies ODbL
for its geographic database. Retain these source notices when redistributing
this derived geographic data:
https://creativecommons.org/licenses/by-sa/2.0/
https://www.openstreetmap.org/copyright
https://opendatacommons.org/licenses/odbl/1-0/
The map displays linked geoBoundaries and OpenStreetMap attribution.

Download the pinned `geoBoundaries-JPN-ADM2_simplified.geojson` from the source
URL and run `node scripts/prepare-city-areas.mjs <downloaded-file>` to reproduce
all chunks and the index. Coordinates are rounded to five decimals and
boundaries generalised by 0.001 degrees. Small rings and holes are retained.
Only public geography is stored here; no visited-city list or journal records
are included. Visitors fetch the index and only chunks near their destinations
from this site's origin. Travel locations are never submitted to a third-party
boundary lookup service.

Tokyo is represented by its 23 special wards, not the entire prefecture. Other
Japanese places use the containing municipality (preferring an exact city name
when available). Locations outside this dataset retain individual labels and
links, with no fabricated circular area. No destinations are clustered.
