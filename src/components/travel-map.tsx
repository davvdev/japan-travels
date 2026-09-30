'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { FeatureCollection } from 'geojson';
import type { Map as LeafletMap } from 'leaflet';

import type { HomeMapPlace } from '@/lib/content/visitor-types';
import { japanCityCatalog } from '@/lib/geocoding/japan-city-catalog';

const JAPAN_BOUNDS: [[number, number], [number, number]] = [
  [24, 122],
  [46, 146],
];

export function TravelMap({ places }: { places: HomeMapPlace[] }) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>(
    'loading',
  );

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    let observer: ResizeObserver | undefined;

    async function initialize() {
      try {
        const [L, response] = await Promise.all([
          import('leaflet'),
          fetch('/maps/world.geojson', { signal: controller.signal }),
        ]);
        if (!response.ok) throw new Error('Map unavailable');
        const geography = (await response.json()) as FeatureCollection;
        if (cancelled || !container.current) return;

        const map = L.map(container.current, {
          minZoom: 2,
          maxZoom: 10,
          scrollWheelZoom: false,
          zoomAnimation: false,
          fadeAnimation: false,
          zoomSnap: 0.25,
          attributionControl: true,
        });
        mapRef.current = map;
        map.attributionControl.setPrefix(false);
        map.attributionControl.addAttribution(
          '<a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a>',
        );
        L.geoJSON(geography, {
          interactive: false,
          style: (feature) => ({
            color: '#56534d',
            weight: 1,
            fillColor:
              feature?.properties?.countryCode === 'JP' ? '#f3ebdd' : '#c9bca7',
            fillOpacity: 1,
          }),
        }).addTo(map);

        const labelLayers = japanCityCatalog.map((city) => {
          const label = document.createElement('span');
          label.textContent = city.name;
          const marker = L.circleMarker([city.latitude, city.longitude], {
            radius: 2,
            color: '#6b7060',
            fillOpacity: 1,
            interactive: false,
          }).bindTooltip(label, {
            permanent: true,
            direction: 'right',
            className: 'map-city-label',
            opacity: 1,
          });
          return { city, marker };
        });
        function updateLabels() {
          const overview = new Set([
            'Tokyo',
            'Sapporo',
            'Sendai',
            'Osaka',
            'Hiroshima',
            'Fukuoka',
            'Naha',
          ]);
          for (const { city, marker } of labelLayers) {
            const visible = map.getZoom() >= 7 || overview.has(city.name);
            if (visible && !map.hasLayer(marker)) marker.addTo(map);
            if (!visible && map.hasLayer(marker)) map.removeLayer(marker);
          }
        }

        for (const place of places) {
          const content = document.createElement('div');
          const title = document.createElement('strong');
          title.textContent = place.name;
          const link = document.createElement('a');
          link.href = `/places/${encodeURIComponent(place.slug)}`;
          link.textContent = `View stories from ${place.name} →`;
          content.append(title, link);
          L.marker([place.latitude, place.longitude], {
            icon: L.divIcon({
              className: 'travel-marker',
              html: '<span aria-hidden="true"></span>',
              iconSize: [24, 24],
              iconAnchor: [12, 12],
            }),
            title: `Stories from ${place.name}`,
            alt: `Stories from ${place.name}`,
            keyboard: true,
          })
            .bindPopup(content)
            .addTo(map);
        }

        map.fitBounds(JAPAN_BOUNDS, { padding: [20, 20], animate: false });
        map.on('zoomend', updateLabels);
        updateLabels();
        observer = new ResizeObserver(() => map.invalidateSize());
        observer.observe(container.current);
        setStatus('ready');
      } catch {
        if (!cancelled) setStatus('failed');
      }
    }
    void initialize();
    return () => {
      cancelled = true;
      controller.abort();
      observer?.disconnect();
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [places]);

  function resetMap() {
    mapRef.current?.fitBounds(JAPAN_BOUNDS, {
      padding: [20, 20],
      animate: false,
    });
  }

  function showVisits() {
    if (places.length === 0) return;
    mapRef.current?.fitBounds(
      places.map((place) => [place.latitude, place.longitude]),
      {
        padding: [70, 70],
        maxZoom: 7,
        animate: false,
      },
    );
  }

  return (
    <section className="travel-map" aria-label="Interactive travel map">
      <div className="travel-map__toolbar">
        <span>Japan / Travel records</span>
        <div>
          <button
            type="button"
            onClick={resetMap}
            disabled={status !== 'ready'}
          >
            Japan view
          </button>
          {places.length > 0 ? (
            <button
              type="button"
              onClick={showVisits}
              disabled={status !== 'ready'}
            >
              Show visited places
            </button>
          ) : null}
        </div>
      </div>
      <div
        ref={container}
        className="travel-map__canvas"
        role="region"
        aria-label="Map of Japan: drag to pan, use plus and minus to zoom"
      />
      {status !== 'ready' ? (
        <p className="travel-map__status" role="status">
          {status === 'failed'
            ? 'The map could not load. Places are still available below.'
            : 'Loading the map…'}
        </p>
      ) : null}
      <footer className="travel-map__footer">
        <p>
          Drag to explore · Pinch or use + / − to zoom · Markers open stories
        </p>
        <span>{places.length} visited locations</span>
      </footer>
      {places.length > 0 ? (
        <ul className="travel-map__places" aria-label="Published destinations">
          {places.map((place) => (
            <li key={place.id}>
              <Link
                href={`/places/${place.slug}`}
                aria-label={`View stories from ${place.name}`}
              >
                {place.name}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="travel-map__empty">
          Your published locations will appear as red markers.
        </p>
      )}
    </section>
  );
}
