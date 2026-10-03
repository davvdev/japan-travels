'use client';

import { useEffect, useRef, useState } from 'react';
import type {
  Map as MapLibreMap,
  Marker,
  Popup,
  StyleSpecification,
} from 'maplibre-gl';
import type {
  HomeLatestStory,
  HomeMapPlace,
} from '@/lib/content/visitor-types';
import { countryName, formatPublishedDate } from '@/lib/content/visitor-format';
import { translate, type VisitorLocale } from '@/lib/i18n/messages';
import { initialTravelCamera, styleTravelMap } from '@/lib/maps/presentation';
import { LoadingSpinner } from '@/components/loading-spinner';

const MAP_STYLE =
  'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json';

export function TravelMap({
  places,
  latestStory = null,
  locale = 'en',
}: {
  places: HomeMapPlace[];
  latestStory?: HomeLatestStory | null;
  locale?: VisitorLocale;
}) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const selectPlaceRef = useRef<((place: HomeMapPlace) => void) | null>(null);
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>(
    'loading',
  );

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    let dispose: (() => void) | undefined;

    async function initialize() {
      try {
        const M = await import('maplibre-gl');
        M.setWorkerUrl('/maplibre/maplibre-gl-worker.mjs');
        let style: StyleSpecification;
        try {
          const response = await fetch(MAP_STYLE, {
            signal: controller.signal,
            credentials: 'omit',
          });
          if (!response.ok) throw new Error('Map detail unavailable');
          style = (await response.json()) as StyleSpecification;
        } catch {
          if (cancelled) return;
          style = {
            version: 8,
            sources: {
              countries: { type: 'geojson', data: '/maps/world.geojson' },
            },
            layers: [
              {
                id: 'background',
                type: 'background',
                paint: { 'background-color': '#cbd5d7' },
              },
              {
                id: 'countries',
                type: 'fill',
                source: 'countries',
                paint: {
                  'fill-color': '#f8f6f0',
                  'fill-outline-color': '#b4b0a8',
                },
              },
            ],
          };
        }
        if (cancelled || !container.current) return;
        style = styleTravelMap(style, locale);
        const isPhone = window.matchMedia(
          '(max-width: 620px), (pointer: coarse) and (max-height: 620px)',
        ).matches;
        const map = new M.Map({
          container: container.current,
          style,
          ...initialTravelCamera(isPhone),
          minZoom: 2,
          maxZoom: 18,
          maxPitch: 60,
          attributionControl: false,
          dragRotate: true,
          pitchWithRotate: true,
          renderWorldCopies: false,
          pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
          locale: {
            'Map.Title': translate(locale, 'map'),
            'NavigationControl.ZoomIn': translate(locale, 'zoomIn'),
            'NavigationControl.ZoomOut': translate(locale, 'zoomOut'),
            'Popup.Close': translate(locale, 'closePopup'),
          },
        });
        mapRef.current = map;
        dispose = () => {
          map.remove();
          mapRef.current = null;
          selectPlaceRef.current = null;
        };
        map.addControl(
          new M.NavigationControl({ showCompass: false }),
          'top-left',
        );
        map.addControl(
          new M.AttributionControl({
            compact: false,
            customAttribution: style.sources.countries
              ? 'Natural Earth'
              : undefined,
          }),
          'bottom-right',
        );

        const recentPlaceIds = new Set(
          latestStory?.places.map((place) => place.id),
        );
        let markers: Marker[] = [];
        let openPopup: Popup | undefined;
        function placePopup(place: HomeMapPlace) {
          const content = document.createElement('div');
          content.className = 'map-place-popup';
          const title = document.createElement('strong');
          title.textContent = place.name;
          const region = document.createElement('p');
          region.className = 'map-place-popup__region';
          region.textContent = [
            place.region,
            countryName(place.countryCode, locale),
          ]
            .filter(Boolean)
            .join(' / ');
          const count = document.createElement('p');
          count.textContent = translate(
            locale,
            place.storyCount === 1 ? 'storyOne' : 'storyMany',
            { count: place.storyCount },
          );
          content.append(region, title, count);
          if (latestStory && recentPlaceIds.has(place.id)) {
            const newest = document.createElement('a');
            newest.className = 'map-place-popup__new';
            newest.href = `/journal/${encodeURIComponent(latestStory.slug)}`;
            const badge = document.createElement('span');
            badge.className = 'map-new-badge';
            badge.textContent = translate(locale, 'newStoryBadge');
            const name = document.createElement('span');
            name.textContent = latestStory.title;
            const date = document.createElement('time');
            date.dateTime = latestStory.firstPublishedAt;
            date.textContent = formatPublishedDate(
              latestStory.firstPublishedAt,
              locale,
            );
            name.append(date);
            newest.append(badge, name);
            newest.setAttribute(
              'aria-label',
              translate(locale, 'readTitle', { title: latestStory.title }),
            );
            content.append(newest);
          }
          const link = document.createElement('a');
          link.href = `/places/${encodeURIComponent(place.slug)}`;
          link.textContent = translate(locale, 'viewStories', {
            place: place.name,
          });
          content.append(link);
          return content;
        }
        selectPlaceRef.current = (place) => {
          map.flyTo({
            center: [place.longitude, place.latitude],
            zoom: Math.max(map.getZoom(), 9),
            essential: false,
          });
          openPopup?.remove();
          openPopup = new M.Popup({
            offset: 38,
            maxWidth: '300px',
            focusAfterOpen: false,
          })
            .setLngLat([place.longitude, place.latitude])
            .setDOMContent(placePopup(place))
            .addTo(map);
        };

        function updateMarkers() {
          for (const marker of markers) marker.remove();
          markers = [];
          const groups: HomeMapPlace[][] = [];
          for (const place of places) {
            const point = map.project([place.longitude, place.latitude]);
            const group = groups.find(
              ([first]) =>
                point.dist(map.project([first.longitude, first.latitude])) < 48,
            );
            if (group) group.push(place);
            else groups.push([place]);
          }
          for (const group of groups) {
            const isNew = group.some((place) => recentPlaceIds.has(place.id));
            const icon = document.createElement('button');
            icon.type = 'button';
            icon.className = `travel-marker ${isNew ? 'travel-marker--new' : ''}`;
            const title =
              group.length === 1
                ? translate(locale, 'storiesFrom', { place: group[0].name })
                : translate(locale, 'groupedPlaces', {
                    count: group.length,
                    places: group.map((place) => place.name).join(', '),
                  });
            icon.title = title;
            icon.setAttribute('aria-label', title);
            const pin = document.createElement('span');
            pin.className = 'travel-marker__pin';
            pin.setAttribute('aria-hidden', 'true');
            pin.textContent = group.length > 1 ? String(group.length) : '';
            icon.append(pin);
            const label = document.createElement('span');
            label.className = 'travel-marker__label';
            label.setAttribute('aria-hidden', 'true');
            label.textContent = group.length === 1 ? group[0].name : title;
            icon.append(label);
            if (isNew) {
              const badge = document.createElement('span');
              badge.className = 'travel-marker__new';
              badge.textContent = translate(locale, 'newStoryBadge');
              icon.append(badge);
            }
            const coordinates: [number, number] = [
              group.reduce((sum, place) => sum + place.longitude, 0) /
                group.length,
              group.reduce((sum, place) => sum + place.latitude, 0) /
                group.length,
            ];
            icon.addEventListener('click', (event) => {
              event.stopPropagation();
              openPopup?.remove();
              const popupContent = document.createElement('div');
              const sorted = [...group].sort(
                (a, b) =>
                  Number(recentPlaceIds.has(b.id)) -
                  Number(recentPlaceIds.has(a.id)),
              );
              for (const place of sorted)
                popupContent.append(placePopup(place));
              if (group.length > 1) {
                const explore = document.createElement('button');
                explore.type = 'button';
                explore.className = 'map-cluster-explore';
                explore.textContent = translate(locale, 'zoomPlaces');
                explore.addEventListener('click', () => {
                  const bounds = new M.LngLatBounds();
                  for (const place of group)
                    bounds.extend([place.longitude, place.latitude]);
                  openPopup?.remove();
                  map.fitBounds(bounds, {
                    padding: 60,
                    maxZoom: Math.min(map.getZoom() + 3, 17),
                  });
                });
                popupContent.append(explore);
              }
              openPopup = new M.Popup({
                offset: 38,
                maxWidth: '300px',
                focusAfterOpen: true,
              })
                .setLngLat(coordinates)
                .setDOMContent(popupContent)
                .addTo(map);
            });
            markers.push(
              new M.Marker({
                element: icon,
                anchor: 'bottom',
                pitchAlignment: 'viewport',
                rotationAlignment: 'viewport',
              })
                .setLngLat(coordinates)
                .addTo(map),
            );
          }
        }

        // Keep Japan prominent as in the reference. Once there are visits,
        // frame the actual journey, including destinations in other countries.
        if (!isPhone && places.some((place) => place.countryCode !== 'JP')) {
          const bounds = new M.LngLatBounds();
          for (const place of places)
            bounds.extend([place.longitude, place.latitude]);
          map.fitBounds(bounds, { padding: 70, maxZoom: 7, duration: 0 });
        }
        // Rotation and tilt change screen-space distances just like zoom does.
        // Rebuild clusters only when a gesture finishes, not on every frame.
        map.on('moveend', updateMarkers);
        function recordCamera() {
          if (container.current) {
            container.current.dataset.center = map
              .getCenter()
              .toArray()
              .join(',');
            container.current.dataset.zoom = String(map.getZoom());
            container.current.dataset.pitch = String(map.getPitch());
            container.current.dataset.bearing = String(map.getBearing());
          }
        }
        map.on('moveend', recordCamera);
        recordCamera();
        updateMarkers();
        const observer = new ResizeObserver(() => map.resize());
        observer.observe(container.current);
        dispose = () => {
          observer.disconnect();
          openPopup?.remove();
          for (const marker of markers) marker.remove();
          map.remove();
          mapRef.current = null;
          selectPlaceRef.current = null;
        };
        setStatus('ready');
      } catch {
        dispose?.();
        if (!cancelled) setStatus('failed');
      }
    }
    void initialize();
    return () => {
      cancelled = true;
      controller.abort();
      dispose?.();
    };
  }, [places, latestStory, locale]);

  const normalizedQuery = query.trim().toLocaleLowerCase(locale);
  const matches = places
    .filter((place) =>
      [place.name, place.region, countryName(place.countryCode, locale)].some(
        (value) => value?.toLocaleLowerCase(locale).includes(normalizedQuery),
      ),
    )
    .slice(0, 8);
  const visitedLabel = translate(
    locale,
    places.length === 1 ? 'visitedOne' : 'visitedMany',
    { count: '{count}' },
  ).split('{count}');

  return (
    <section
      className="travel-map"
      aria-label={translate(locale, 'interactiveMap')}
    >
      <div className="travel-map__counter">
        {visitedLabel[0] ? <span>{visitedLabel[0]}</span> : null}
        <strong>{places.length}</strong>
        <span>{visitedLabel[1]}</span>
      </div>
      <div
        className="map-search"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget))
            setSearchOpen(false);
        }}
      >
        <input
          type="search"
          aria-label={translate(locale, 'searchPlaces')}
          placeholder={translate(locale, 'searchCity')}
          value={query}
          onFocus={() => setSearchOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setSearchOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setSearchOpen(false);
            if (event.key === 'Enter' && normalizedQuery && matches[0]) {
              selectPlaceRef.current?.(matches[0]);
              setSearchOpen(false);
            }
          }}
        />
        {searchOpen && normalizedQuery ? (
          <div className="map-search__results">
            {matches.length ? (
              matches.map((place) => (
                <button
                  type="button"
                  key={place.id}
                  onClick={() => {
                    selectPlaceRef.current?.(place);
                    setQuery(place.name);
                    setSearchOpen(false);
                  }}
                >
                  {place.name}
                  <small>
                    {[place.region, countryName(place.countryCode, locale)]
                      .filter(Boolean)
                      .join(' / ')}
                  </small>
                </button>
              ))
            ) : (
              <p role="status">{translate(locale, 'noMatchingPlace')}</p>
            )}
          </div>
        ) : null}
      </div>
      <div
        ref={container}
        className="travel-map__canvas"
        role="region"
        aria-label={translate(locale, 'mapRegion')}
      />
      {status === 'loading' ? (
        <div className="travel-map__loading">
          <LoadingSpinner label={translate(locale, 'loadingMap')} />
        </div>
      ) : null}
      {status === 'failed' ? (
        <p className="travel-map__status" role="status">
          {translate(locale, 'failedMap')}
        </p>
      ) : null}
    </section>
  );
}
