'use client';

import { MAP_WORKER_URL } from '@/lib/maps/worker-url';

import { useEffect, useRef, useState } from 'react';
import type { Map as TravelMap, Marker } from 'maplibre-gl';
import { cartoResourceUrl, loadBasemapStyle } from '@/lib/maps/basemap';
import { styleTravelMap } from '@/lib/maps/presentation';
import { LoadingSpinner } from './loading-spinner';

export type LocationCoordinates = { latitude: number; longitude: number };

export function CustomLocationMap({
  value,
  onChange,
}: {
  value: LocationCoordinates | null;
  onChange: (coordinates: LocationCoordinates) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<TravelMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const callback = useRef(onChange);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>(
    'loading',
  );

  useEffect(() => {
    callback.current = onChange;
  }, [onChange]);

  useEffect(() => {
    const controller = new AbortController();
    let disposed = false;
    async function initialize() {
      try {
        const M = await import('maplibre-gl');
        M.setWorkerUrl(MAP_WORKER_URL);
        const style = styleTravelMap(
          await loadBasemapStyle(controller.signal),
          'en',
        );
        if (disposed || !container.current) return;
        const instance = new M.Map({
          container: container.current,
          style,
          center: [137, 36],
          zoom: 3,
          minZoom: 1,
          maxZoom: 18,
          attributionControl: false,
          renderWorldCopies: false,
          pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
          transformRequest: (url) => ({
            url: cartoResourceUrl(
              url,
              process.env.NEXT_PUBLIC_CARTO_BASEMAP_KEY,
            ),
            credentials: 'same-origin',
          }),
        });
        instance.addControl(
          new M.NavigationControl({ showCompass: false }),
          'top-left',
        );
        instance.addControl(
          new M.AttributionControl({
            compact: true,
            customAttribution: style.sources.countries
              ? 'Natural Earth'
              : undefined,
          }),
        );
        map.current = instance;
        const pin = new M.Marker({ color: '#d74450', draggable: true });
        marker.current = pin;
        pin.on('dragend', () => {
          const point = pin.getLngLat().wrap();
          callback.current({ latitude: point.lat, longitude: point.lng });
        });
        instance.on('click', (event) => {
          const point = event.lngLat.wrap();
          callback.current({ latitude: point.lat, longitude: point.lng });
        });
        instance.once('load', () => {
          if (!disposed) setStatus('ready');
        });
      } catch {
        if (!disposed) setStatus('failed');
      }
    }
    void initialize();
    return () => {
      disposed = true;
      controller.abort();
      marker.current?.remove();
      marker.current = null;
      map.current?.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    if (status !== 'ready' || !map.current || !marker.current) return;
    if (value) {
      marker.current
        .setLngLat([value.longitude, value.latitude])
        .addTo(map.current);
      if (
        !map.current.getBounds().contains([value.longitude, value.latitude])
      ) {
        map.current.easeTo({
          center: [value.longitude, value.latitude],
          duration: 300,
        });
      }
    } else marker.current.remove();
  }, [value, status]);

  return (
    <div
      className="custom-location-map"
      aria-label="Choose a place on the world map"
    >
      <div ref={container} className="custom-location-map__canvas" />
      {status === 'loading' ? (
        <div className="custom-location-map__status">
          <LoadingSpinner label="Loading map" />
        </div>
      ) : null}
      {status === 'failed' ? (
        <p className="custom-location-map__status" role="status">
          Map unavailable. Enter coordinates below.
        </p>
      ) : null}
    </div>
  );
}
