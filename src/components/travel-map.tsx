'use client';

import { useEffect, useRef, useState } from 'react';
import type {
  Map as MapLibreMap,
  Marker,
  Offset,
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
import { cartoResourceUrl, loadBasemapStyle } from '@/lib/maps/basemap';
import {
  addVisitedCityAreas,
  buildVisitedCityAreas,
  loadCityBoundaries,
  VISITED_CITY_FILL,
} from '@/lib/maps/city-areas';
import { placeCityLabel, type LabelBox } from '@/lib/maps/label-placement';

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
        let style: StyleSpecification = await loadBasemapStyle(
          controller.signal,
        );
        const boundaries = await loadCityBoundaries(places, controller.signal);
        if (cancelled || !container.current) return;
        const recentPlaceIds = new Set(
          latestStory?.places.map((place) => place.id),
        );
        const areas = buildVisitedCityAreas(places, boundaries, recentPlaceIds);
        style = styleTravelMap(style, locale);
        addVisitedCityAreas(style, areas);
        container.current.dataset.areaCount = String(areas.features.length);
        const isPhone = window.matchMedia(
          '(max-width: 620px), (pointer: coarse) and (max-height: 620px)',
        ).matches;
        const map = new M.Map({
          container: container.current,
          style,
          transformRequest: (url) => ({
            url: cartoResourceUrl(
              url,
              process.env.NEXT_PUBLIC_CARTO_BASEMAP_KEY,
            ),
            credentials: 'same-origin',
            referrerPolicy: 'origin',
          }),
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

        const markers: Marker[] = [];
        let openPopup: Popup | undefined;
        let popupLabel: { icon: HTMLButtonElement; marker: Marker } | undefined;
        function popupPadding() {
          const frame = container.current?.getBoundingClientRect();
          const header = container.current
            ?.closest('.journal-site')
            ?.querySelector('.site-header')
            ?.getBoundingClientRect();
          return {
            top: Math.max(0, (header?.bottom ?? 0) - (frame?.top ?? 0)) + 12,
            bottom: 12,
            left: 12,
            right: 12,
          };
        }
        function labelPopupOffset(): Offset {
          if (!popupLabel) return 16;
          const { icon, marker } = popupLabel;
          const { x, y } = marker.getOffset();
          const halfWidth = icon.offsetWidth / 2;
          const halfHeight = icon.offsetHeight / 2;
          const gap = 12;
          // Reserve the entire button, including its touch target, whichever
          // side MapLibre chooses when fitting the popup within the viewport.
          return {
            center: [x, y + halfHeight + gap],
            top: [x, y + halfHeight + gap],
            bottom: [x, y - halfHeight - gap],
            left: [x + halfWidth + gap, y],
            right: [x - halfWidth - gap, y],
            'top-left': [x - halfWidth, y + halfHeight + gap],
            'top-right': [x + halfWidth, y + halfHeight + gap],
            'bottom-left': [x - halfWidth, y - halfHeight - gap],
            'bottom-right': [x + halfWidth, y - halfHeight - gap],
          };
        }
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
        function openPlacePopup(
          place: HomeMapPlace,
          focusAfterOpen: boolean,
          coordinates: [number, number] = [place.longitude, place.latitude],
          label?: { icon: HTMLButtonElement; marker: Marker },
        ) {
          openPopup?.remove();
          popupLabel = label;
          if (isPhone && focusAfterOpen)
            map.panTo(coordinates, { duration: 0 });
          openPopup = new M.Popup({
            offset: labelPopupOffset(),
            padding: popupPadding(),
            anchor: isPhone ? 'top' : undefined,
            maxWidth: '300px',
            focusAfterOpen,
          })
            .setLngLat(coordinates)
            .setDOMContent(placePopup(place))
            .addTo(map);
          openPopup.on('close', () => {
            openPopup = undefined;
            popupLabel = undefined;
          });
        }
        selectPlaceRef.current = (place) => {
          const camera = {
            center: [place.longitude, place.latitude] as [number, number],
            zoom: Math.max(map.getZoom(), 9),
          };
          if (isPhone) map.jumpTo(camera);
          else
            map.flyTo({
              ...camera,
              essential: false,
            });
          openPlacePopup(place, false);
        };
        if (areas.features.length) {
          map.on('click', VISITED_CITY_FILL, (event) => {
            const place = places.find(
              (place) => place.id === event.features?.[0].properties?.placeId,
            );
            if (place)
              openPlacePopup(place, true, [event.lngLat.lng, event.lngLat.lat]);
          });
          map.on('mouseenter', VISITED_CITY_FILL, () => {
            map.getCanvas().style.cursor = 'pointer';
          });
          map.on('mouseleave', VISITED_CITY_FILL, () => {
            map.getCanvas().style.cursor = '';
          });
        }

        const labels = [...places]
          .sort((a, b) => b.latitude - a.latitude || a.longitude - b.longitude)
          .map((place) => {
            const isNew = recentPlaceIds.has(place.id);
            const icon = document.createElement('button');
            icon.type = 'button';
            icon.className = `travel-marker travel-area-marker ${isNew ? 'travel-marker--new' : ''}`;
            icon.setAttribute(
              'aria-label',
              translate(locale, 'storiesFrom', { place: place.name }),
            );
            const color =
              areas.features.find(
                (feature) => feature.properties.placeId === place.id,
              )?.properties.color ?? '#d1d3d6';
            icon.style.setProperty('--area-color', color);
            const leader = document.createElement('span');
            leader.className = 'travel-area-marker__leader';
            leader.setAttribute('aria-hidden', 'true');
            icon.append(leader);
            const label = document.createElement('span');
            label.className = 'travel-marker__label';
            label.setAttribute('aria-hidden', 'true');
            label.textContent = place.name;
            if (isNew) {
              const badge = document.createElement('span');
              badge.className = 'travel-marker__new';
              badge.textContent = translate(locale, 'newStoryBadge');
              label.append(badge);
            }
            icon.append(label);
            icon.addEventListener('click', (event) => {
              event.stopPropagation();
              openPlacePopup(place, true, undefined, { icon, marker });
            });
            const marker = new M.Marker({
              element: icon,
              anchor: 'center',
              pitchAlignment: 'viewport',
              rotationAlignment: 'viewport',
            })
              .setLngLat([place.longitude, place.latitude])
              .addTo(map);
            markers.push(marker);
            return { place, icon, leader, marker };
          });

        function positionLabels() {
          if (!container.current) return;
          const frame = container.current.getBoundingClientRect();
          const occupied: LabelBox[] = [];
          const shell = container.current.closest('.journal-site');
          for (const element of shell?.querySelectorAll(
            '.site-header, .map-search, .travel-map__counter, .maplibregl-ctrl-group, .home-polls',
          ) ?? []) {
            const box = element.getBoundingClientRect();
            occupied.push({
              x: box.x - frame.x,
              y: box.y - frame.y,
              width: box.width,
              height: box.height,
            });
          }
          for (const { place, icon, leader, marker } of labels) {
            const point = map.project([place.longitude, place.latitude]);
            const visible =
              point.x > -100 &&
              point.x < frame.width + 100 &&
              point.y > -100 &&
              point.y < frame.height + 100;
            const [x, y] = visible
              ? placeCityLabel(
                  point,
                  icon.offsetWidth,
                  icon.offsetHeight,
                  occupied,
                  { width: frame.width, height: frame.height },
                )
              : [0, 0];
            marker.setOffset([x, y]);
            leader.style.width = `${Math.hypot(x, y)}px`;
            leader.style.transform = `rotate(${Math.atan2(-y, -x)}rad)`;
          }
          openPopup?.setPadding(popupPadding());
          if (popupLabel) openPopup?.setOffset(labelPopupOffset());
        }
        // Labels stay independent during zoom, pan, rotation and resizing.
        // Only their screen offsets move; municipal fills remain geographic.
        map.on('move', positionLabels);
        map.on('resize', positionLabels);
        map.on('load', positionLabels);

        // Keep Japan prominent as in the reference. Once there are visits,
        // frame the actual journey, including destinations in other countries.
        if (!isPhone && places.some((place) => place.countryCode !== 'JP')) {
          const bounds = new M.LngLatBounds();
          for (const place of places)
            bounds.extend([place.longitude, place.latitude]);
          map.fitBounds(bounds, { padding: 70, maxZoom: 7, duration: 0 });
        }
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
        positionLabels();
        const observer = new ResizeObserver(() => {
          map.resize();
          positionLabels();
        });
        observer.observe(container.current);
        const header = container.current
          .closest('.journal-site')
          ?.querySelector('.site-header');
        if (header) observer.observe(header);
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
