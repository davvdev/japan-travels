# Geographic data

`world.geojson` is a reduced-property copy of Natural Earth's 1:50m country
boundaries, downloaded from the project's maintained repository:
https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_admin_0_countries.geojson

Natural Earth geographic data is public domain:
https://www.naturalearthdata.com/about/terms-of-use/

Run `node scripts/prepare-map.mjs <downloaded-source.geojson>` to reproduce it.
Only names, country codes, and geometry are kept. It contains no travel records.
