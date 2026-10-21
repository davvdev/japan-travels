'use client';

import { useEffect, useId, useRef, useState } from 'react';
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
  HomeMapTrip,
  HomeJournalData,
} from '@/lib/content/visitor-types';
import { countryName, formatPublishedDate } from '@/lib/content/visitor-format';
import { translate, type VisitorLocale } from '@/lib/i18n/messages';
import {
  addMapRelief,
  frameSouthwestJapan,
  initialTravelCamera,
  styleTravelMap,
  updateMapLocale,
} from '@/lib/maps/presentation';
import {
  addTripRoutes,
  TRIP_ROUTE_LINE,
  tripRoutePaint,
} from '@/lib/maps/trip-routes';
import { useVisitorLocale } from './visitor-locale';
import { LoadingSpinner } from '@/components/loading-spinner';
import { cartoResourceUrl, loadBasemapStyle } from '@/lib/maps/basemap';
import {
  addVisitedCityAreas,
  buildVisitedCityAreas,
  loadCityBoundaries,
  VISITED_CITY_FILL,
  CITY_AREA_SOURCE,
} from '@/lib/maps/city-areas';
import { placeCityLabel, type LabelBox } from '@/lib/maps/label-placement';
import { MAP_WORKER_URL } from '@/lib/maps/worker-url';
import { visibleCityLabelIds } from '@/lib/maps/label-visibility';
import { MapVisitCounter } from './map-visit-counter';
import { useHasSeenStory, useMarkStorySeen } from './visitor-reading';

const EMPTY_TRIPS: HomeMapTrip[] = [];

export function TravelMap({
  places,
  trips = EMPTY_TRIPS,
  latestStory = null,
  locale: initialLocale = 'en',
}: {
  places: HomeMapPlace[];
  trips?: HomeMapTrip[];
  latestStory?: HomeLatestStory | null;
  locale?: VisitorLocale;
}) {
  const locale = useVisitorLocale(initialLocale);
  const unread = !useHasSeenStory(latestStory?.id);
  const markSeen = useMarkStorySeen();
  const unreadRef = useRef(unread);
  const markSeenRef = useRef(markSeen);
  const updateReadingRef = useRef<(() => void) | null>(null);
  const localeRef = useRef(locale);
  const localizeRef = useRef<(() => void) | null>(null);
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const selectPlaceRef = useRef<((place: HomeMapPlace) => void) | null>(null);
  const showLatestRef = useRef<(() => void) | null>(null);
  const selectTripRef = useRef<((id: string, fit?: boolean) => void) | null>(
    null,
  );
  const selectedTripRef = useRef('');
  const [selectedTripId, setSelectedTripId] = useState('');
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [tripPickerOpen, setTripPickerOpen] = useState(false);
  const tripPickerId = useId();
  const tripToggleRef = useRef<HTMLButtonElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>(
    'loading',
  );

  useEffect(() => {
    localeRef.current = locale;
    localizeRef.current?.();
  }, [locale]);
  useEffect(() => {
    unreadRef.current = unread;
    markSeenRef.current = markSeen;
    updateReadingRef.current?.();
  }, [unread, markSeen]);

  // Server actions may return equal data in fresh arrays. Only rebuild the
  // engine when map content changes, preserving the camera and selected trip.
  const mapData = JSON.stringify({ places, trips, latestStory });
  useEffect(() => {
    const { places, trips, latestStory } = JSON.parse(
      mapData,
    ) as HomeJournalData;
    const text = (
      key: Parameters<typeof translate>[1],
      values?: Record<string, string | number>,
    ) => translate(localeRef.current, key, values);
    let cancelled = false;
    const controller = new AbortController();
    let dispose: (() => void) | undefined;

    async function initialize() {
      try {
        const [M, basemap, boundaries] = await Promise.all([
          import('maplibre-gl'),
          loadBasemapStyle(controller.signal),
          loadCityBoundaries(places, controller.signal),
        ]);
        if (cancelled || !container.current) return;
        M.setWorkerUrl(MAP_WORKER_URL);
        const recentPlaceIds = new Set(
          latestStory?.places.map((place) => place.id),
        );
        const areas = buildVisitedCityAreas(places, boundaries, recentPlaceIds);
        const style: StyleSpecification = styleTravelMap(
          basemap,
          localeRef.current,
        );
        addMapRelief(style);
        addVisitedCityAreas(style, areas);
        addTripRoutes(style, trips, places);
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
          // City labels and controls remain native-resolution DOM; reduce the
          // expensive WebGL surface on high-density phones by 44% versus 2x.
          pixelRatio: Math.min(window.devicePixelRatio || 1, isPhone ? 1.5 : 2),
          fadeDuration: 150,
          maxTileCacheZoomLevels: isPhone ? 3 : 5,
          locale: {
            'Map.Title': text('map'),
            'NavigationControl.ZoomIn': text('zoomIn'),
            'NavigationControl.ZoomOut': text('zoomOut'),
            'Popup.Close': text('closePopup'),
          },
        });
        const openingCamera = isPhone
          ? initialTravelCamera(true)
          : frameSouthwestJapan(map);
        mapRef.current = map;
        dispose = () => {
          map.remove();
          localizeRef.current = null;
          updateReadingRef.current = null;
          mapRef.current = null;
          selectPlaceRef.current = null;
          showLatestRef.current = null;
          selectTripRef.current = null;
        };
        map.addControl(
          new M.NavigationControl({ showCompass: false }),
          'top-left',
        );
        for (const [selector, path] of [
          ['.maplibregl-ctrl-zoom-in', '<path d="M5 12h14M12 5v14"/>'],
          ['.maplibregl-ctrl-zoom-out', '<path d="M5 12h14"/>'],
        ]) {
          const icon = map
            .getContainer()
            .querySelector(`${selector} .maplibregl-ctrl-icon`);
          if (icon)
            icon.innerHTML = `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff3dc" stroke-width="2">${path}</svg>`;
        }
        let resetControl: HTMLDivElement | undefined;
        map.addControl(
          {
            onAdd() {
              resetControl = document.createElement('div');
              resetControl.className =
                'maplibregl-ctrl maplibregl-ctrl-group map-reset-control';
              const button = document.createElement('button');
              button.type = 'button';
              button.title = text('resetMapView');
              button.setAttribute('aria-label', button.title);
              button.innerHTML =
                '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 9a8 8 0 1 1-.2 5M4 4v5h5"/><path d="m12 7 3 8-3-2-3 2 3-8Z"/></svg>';
              button.addEventListener('click', () => {
                cancelArrival();
                openPopup?.remove();
                selectedPlaceId = '';
                selectTrip('', false);
                map.easeTo({
                  ...openingCamera,
                  duration: window.matchMedia(
                    '(prefers-reduced-motion: reduce)',
                  ).matches
                    ? 0
                    : 450,
                });
              });
              resetControl.append(button);
              return resetControl;
            },
            onRemove() {
              resetControl?.remove();
            },
          },
          'top-left',
        );
        map.addControl(
          new M.AttributionControl({
            compact: undefined,
            customAttribution: style.sources.countries
              ? 'Natural Earth'
              : undefined,
          }),
          'bottom-right',
        );

        let styleReady = false;
        const markers: Marker[] = [];
        let openPopup: Popup | undefined;
        let popupLocale: VisitorLocale | undefined;
        let selectedPlaceId = '';
        let popupLabel: { icon: HTMLButtonElement; marker: Marker } | undefined;
        let arrival: (() => void) | undefined;
        let labelFrame = 0;
        function cancelArrival() {
          if (arrival) map.off('moveend', arrival);
          arrival = undefined;
        }
        function updateHighlights() {
          const trip = trips.find(
            (trip) => trip.id === selectedTripRef.current,
          );
          const related = new Set(trip?.stops ?? []);
          for (const { place, icon } of labels) {
            icon.classList.toggle(
              'travel-marker--selected',
              place.id === selectedPlaceId,
            );
            icon.classList.toggle(
              'travel-marker--related',
              related.has(place.id),
            );
            icon.classList.toggle(
              'travel-marker--muted',
              Boolean(trip) && !related.has(place.id),
            );
          }
          if (map.getSource(CITY_AREA_SOURCE)) {
            for (const feature of areas.features)
              map.setFeatureState(
                { source: CITY_AREA_SOURCE, id: feature.id },
                {
                  active: feature.id === selectedPlaceId,
                  recent:
                    unreadRef.current &&
                    recentPlaceIds.has(feature.properties.placeId),
                  related: related.has(feature.properties.placeId),
                  muted:
                    Boolean(trip) && !related.has(feature.properties.placeId),
                },
              );
          }
          if (map.getLayer(TRIP_ROUTE_LINE)) {
            const paint = tripRoutePaint(selectedTripRef.current);
            map.setPaintProperty(
              TRIP_ROUTE_LINE,
              'line-color',
              paint['line-color'],
            );
            map.setPaintProperty(
              TRIP_ROUTE_LINE,
              'line-width',
              paint['line-width'],
            );
            map.setPaintProperty(
              TRIP_ROUTE_LINE,
              'line-opacity',
              paint['line-opacity'],
            );
          }
          if (container.current) {
            container.current.dataset.selectedTrip = trip?.id ?? '';
            container.current.dataset.tripStopCount = String(related.size);
          }
        }
        function framePlaces(targets: HomeMapPlace[]) {
          cancelArrival();
          openPopup?.remove();
          const bounds = new M.LngLatBounds();
          for (const place of targets)
            bounds.extend([place.longitude, place.latitude]);
          if (!bounds.isEmpty())
            map.fitBounds(bounds, {
              padding: {
                top: Math.min(
                  (container.current?.clientHeight ?? 800) * 0.45,
                  popupPadding().top + 150,
                ),
                bottom: 50,
                left: isPhone ? 35 : 100,
                right: isPhone ? 35 : 100,
              },
              maxZoom: 9,
              duration: window.matchMedia('(prefers-reduced-motion: reduce)')
                .matches
                ? 0
                : 450,
            });
        }
        function selectTrip(id: string, fit = false) {
          const trip = trips.find((trip) => trip.id === id);
          selectedTripRef.current = trip?.id ?? '';
          setSelectedTripId(selectedTripRef.current);
          updateHighlights();
          requestAnimationFrame(positionLabels);
          if (fit && trip)
            framePlaces(
              trip.stops.flatMap(
                (id) => places.find((place) => place.id === id) ?? [],
              ),
            );
        }
        selectTripRef.current = selectTrip;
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
            countryName(place.countryCode, localeRef.current),
          ]
            .filter(Boolean)
            .join(' / ');
          const count = document.createElement('p');
          count.textContent = text(
            place.storyCount === 1 ? 'storyOne' : 'storyMany',
            { count: place.storyCount },
          );
          content.append(region, title, count);
          const relatedTrips = trips.filter((trip) =>
            trip.stops.includes(place.id),
          );
          if (relatedTrips.length > 1) {
            const tripLabel = document.createElement('label');
            tripLabel.className = 'map-place-popup__trip';
            tripLabel.append(document.createTextNode(text('mapTrip')));
            const picker = document.createElement('select');
            for (const trip of relatedTrips) {
              const option = document.createElement('option');
              option.value = trip.id;
              option.textContent = trip.title;
              picker.append(option);
            }
            picker.value = selectedTripRef.current;
            picker.addEventListener('change', () => selectTrip(picker.value));
            tripLabel.append(picker);
            content.append(tripLabel);
          }
          if (latestStory && recentPlaceIds.has(place.id)) {
            const newest = document.createElement('a');
            newest.className = 'map-place-popup__new';
            newest.href = `/journal/${encodeURIComponent(latestStory.slug)}`;
            const badge = document.createElement('span');
            badge.className = 'map-new-badge';
            badge.textContent = text('newStoryBadge');
            const name = document.createElement('span');
            name.textContent = latestStory.title;
            const date = document.createElement('time');
            date.dateTime = latestStory.firstPublishedAt;
            date.textContent = formatPublishedDate(
              latestStory.firstPublishedAt,
              localeRef.current,
            );
            name.append(date);
            if (unreadRef.current) newest.append(badge);
            newest.append(name);
            newest.setAttribute(
              'aria-label',
              text('readTitle', { title: latestStory.title }),
            );
            content.append(newest);
          }
          const link = document.createElement('a');
          link.href = `/places/${encodeURIComponent(place.slug)}`;
          link.textContent = text('viewStories', {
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
          // Give the popup room on narrow screens without clearing any vote.
          if (isPhone) {
            const pollDock = container.current
              ?.closest('.home-screen')
              ?.querySelector<HTMLDetailsElement>('.home-polls');
            if (pollDock) pollDock.open = false;
          }
          selectedPlaceId = place.id;
          const related = trips.filter((trip) => trip.stops.includes(place.id));
          if (!related.some((trip) => trip.id === selectedTripRef.current))
            selectTrip(related[0]?.id ?? '');
          updateHighlights();
          popupLabel = label;
          openPopup = new M.Popup({
            offset: labelPopupOffset(),
            padding: popupPadding(),
            anchor: isPhone ? 'top' : undefined,
            maxWidth: '300px',
            // Focus once when opening from a label. Updating translated popup
            // content later must not steal focus from search or navigation.
            focusAfterOpen: false,
          })
            .setLngLat(coordinates)
            .setDOMContent(placePopup(place))
            .addTo(map);
          popupLocale = localeRef.current;
          localizePopupClose();
          if (focusAfterOpen)
            openPopup
              .getElement()
              .querySelector<HTMLElement>('a, select, button')
              ?.focus({ preventScroll: true });
          openPopup.on('close', () => {
            openPopup = undefined;
            popupLocale = undefined;
            popupLabel = undefined;
            selectedPlaceId = '';
            updateHighlights();
            requestAnimationFrame(positionLabels);
          });
        }
        function travelToPlace(
          place: HomeMapPlace,
          zoomIn: boolean,
          focus: boolean,
        ) {
          cancelArrival();
          map.stop();
          openPopup?.remove();
          if (latestStory && recentPlaceIds.has(place.id))
            markSeenRef.current(latestStory.id);
          arrival = () => {
            arrival = undefined;
            openPlacePopup(
              place,
              focus,
              undefined,
              labels.find((label) => label.place.id === place.id),
            );
          };
          map.once('moveend', arrival);
          map.easeTo({
            center: [place.longitude, place.latitude],
            zoom: zoomIn ? Math.max(map.getZoom(), 9) : map.getZoom(),
            duration: window.matchMedia('(prefers-reduced-motion: reduce)')
              .matches
              ? 0
              : 650,
            essential: false,
          });
        }
        selectPlaceRef.current = (place) => {
          travelToPlace(place, true, false);
        };
        showLatestRef.current = () => {
          const latestPlaces = places.filter((place) =>
            recentPlaceIds.has(place.id),
          );
          if (isPhone) {
            const poll = container.current
              ?.closest('.home-screen')
              ?.querySelector<HTMLDetailsElement>('.home-polls');
            if (poll) poll.open = false;
          }
          if (latestPlaces.length === 1) {
            selectPlaceRef.current?.(latestPlaces[0]);
            selectTrip('', false);
          } else if (
            latestStory &&
            trips.some((trip) => trip.id === latestStory.id)
          ) {
            selectTrip(latestStory.id, true);
          } else if (latestPlaces.length) {
            selectTrip('', false);
            framePlaces(latestPlaces);
          }
        };
        if (areas.features.length) {
          map.on('click', VISITED_CITY_FILL, (event) => {
            const place = places.find(
              (place) => place.id === event.features?.[0].properties?.placeId,
            );
            if (place) travelToPlace(place, false, true);
          });
          let hovered: string | undefined;
          map.on('mousemove', VISITED_CITY_FILL, (event) => {
            map.getCanvas().style.cursor = 'pointer';
            if (hovered)
              map.setFeatureState(
                { source: CITY_AREA_SOURCE, id: hovered },
                { hover: false },
              );
            hovered = event.features?.[0]?.properties?.placeId;
            if (hovered)
              map.setFeatureState(
                { source: CITY_AREA_SOURCE, id: hovered },
                { hover: true },
              );
          });
          map.on('mouseleave', VISITED_CITY_FILL, () => {
            map.getCanvas().style.cursor = '';
            if (hovered)
              map.setFeatureState(
                { source: CITY_AREA_SOURCE, id: hovered },
                { hover: false },
              );
            hovered = undefined;
          });
        }

        const labels = [...places]
          .sort((a, b) => b.latitude - a.latitude || a.longitude - b.longitude)
          .map((place) => {
            const isNew = unreadRef.current && recentPlaceIds.has(place.id);
            const icon = document.createElement('button');
            icon.type = 'button';
            icon.className = `travel-marker travel-area-marker ${isNew ? 'travel-marker--new' : ''}`;
            icon.dataset.latestLocation = String(recentPlaceIds.has(place.id));
            icon.setAttribute(
              'aria-label',
              text('storiesFrom', { place: place.name }),
            );
            const color =
              areas.features.find(
                (feature) => feature.properties.placeId === place.id,
              )?.properties.color ?? '#d1d3d6';
            icon.style.setProperty('--area-color', color);
            icon.addEventListener('mouseenter', () => {
              if (map.getSource(CITY_AREA_SOURCE))
                map.setFeatureState(
                  { source: CITY_AREA_SOURCE, id: place.id },
                  { hover: true },
                );
            });
            icon.addEventListener('mouseleave', () => {
              if (map.getSource(CITY_AREA_SOURCE))
                map.setFeatureState(
                  { source: CITY_AREA_SOURCE, id: place.id },
                  { hover: false },
                );
            });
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
              badge.textContent = text('newStoryBadge');
              label.append(badge);
            }
            icon.append(label);
            icon.addEventListener('click', (event) => {
              event.stopPropagation();
              travelToPlace(place, false, true);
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

        function updateReading() {
          for (const { place, icon } of labels) {
            const isNew = unreadRef.current && recentPlaceIds.has(place.id);
            icon.classList.toggle('travel-marker--new', isNew);
            const existing = icon.querySelector('.travel-marker__new');
            if (isNew && !existing) {
              const badge = document.createElement('span');
              badge.className = 'travel-marker__new';
              badge.textContent = text('newStoryBadge');
              icon.querySelector('.travel-marker__label')?.append(badge);
            } else if (!isNew) existing?.remove();
          }
          const newest = openPopup
            ?.getElement()
            .querySelector('.map-place-popup__new');
          const badge = newest?.querySelector('.map-new-badge');
          if (!unreadRef.current) badge?.remove();
          else if (newest && !badge) {
            const added = document.createElement('span');
            added.className = 'map-new-badge';
            added.textContent = text('newStoryBadge');
            newest.prepend(added);
          }
          updateHighlights();
          positionLabels();
        }
        updateReadingRef.current = updateReading;
        function positionLabels() {
          if (labelFrame) return;
          labelFrame = requestAnimationFrame(() => {
            labelFrame = 0;
            layoutLabels();
          });
        }
        function layoutLabels() {
          if (!container.current) return;
          const frame = container.current.getBoundingClientRect();
          const occupied: LabelBox[] = [];
          const shell = container.current.closest('.journal-site');
          for (const element of shell?.querySelectorAll(
            '.site-header, .header-account__items, .language-menu__options, .home-notice, .map-search, .map-search__results, .map-trip-picker, .travel-map__counter, .maplibregl-ctrl-group, .maplibregl-ctrl-attrib, .home-polls',
          ) ?? []) {
            const box = element.getBoundingClientRect();
            if (!box.width || !box.height) continue;
            occupied.push({
              x: box.x - frame.x,
              y: box.y - frame.y,
              width: box.width,
              height: box.height,
            });
          }
          // Read every label size before changing any offsets. Interleaving
          // these reads and writes forces repeated layout while dragging.
          const measured = labels.map((label) => ({
            ...label,
            width: label.icon.offsetWidth,
            height: label.icon.offsetHeight,
            point: map.project([label.place.longitude, label.place.latitude]),
          }));
          const related = new Set(
            trips.find((trip) => trip.id === selectedTripRef.current)?.stops ??
              [],
          );
          const visibleIds = visibleCityLabelIds(
            measured
              .filter(
                ({ point }) =>
                  point.x >= 0 &&
                  point.x <= frame.width &&
                  point.y >= 0 &&
                  point.y <= frame.height,
              )
              .map(({ place, point }) => ({
                id: place.id,
                point,
                storyCount: place.storyCount,
                selected: place.id === selectedPlaceId,
                related: related.has(place.id),
                recent: unreadRef.current && recentPlaceIds.has(place.id),
              })),
            {
              width: frame.width,
              height: frame.height,
              compact:
                frame.width <= 620 ||
                window.matchMedia('(pointer: coarse) and (max-height: 620px)')
                  .matches,
              zoom: map.getZoom(),
            },
          );
          for (const {
            width,
            height,
            point,
            leader,
            marker,
            icon,
            place,
          } of measured) {
            const visible = visibleIds.has(place.id);
            icon.style.visibility = visible ? '' : 'hidden';
            icon.inert = !visible;
            const [x, y] = visible
              ? placeCityLabel(point, width, height, occupied, {
                  width: frame.width,
                  height: frame.height,
                })
              : [0, 0];
            const previous = marker.getOffset();
            if (previous.x !== x || previous.y !== y || !leader.style.width) {
              marker.setOffset([x, y]);
              leader.style.width = `${Math.hypot(x, y)}px`;
              leader.style.transform = `rotate(${Math.atan2(-y, -x)}rad)`;
            }
          }
          openPopup?.setPadding(popupPadding());
          if (popupLabel) openPopup?.setOffset(labelPopupOffset());
        }
        function localizePopupClose() {
          const button = openPopup
            ?.getElement()
            ?.querySelector('button.maplibregl-popup-close-button');
          button?.setAttribute('aria-label', text('closePopup'));
          button?.setAttribute('title', text('closePopup'));
        }
        function localizeMap() {
          if (styleReady) updateMapLocale(map, localeRef.current);
          map.getCanvas().setAttribute('aria-label', text('map'));
          for (const [selector, key] of [
            ['.maplibregl-ctrl-zoom-in', 'zoomIn'],
            ['.maplibregl-ctrl-zoom-out', 'zoomOut'],
            ['.map-reset-control button', 'resetMapView'],
          ] as const) {
            const button = map.getContainer().querySelector(selector);
            button?.setAttribute('title', text(key));
            button?.setAttribute('aria-label', text(key));
          }
          for (const { place, icon } of labels) {
            icon.setAttribute(
              'aria-label',
              text('storiesFrom', { place: place.name }),
            );
            const badge = icon.querySelector('.travel-marker__new');
            if (badge) badge.textContent = text('newStoryBadge');
          }
          const place = places.find((place) => place.id === selectedPlaceId);
          if (openPopup && place && popupLocale !== localeRef.current) {
            openPopup.setDOMContent(placePopup(place));
            popupLocale = localeRef.current;
          }
          localizePopupClose();
          positionLabels();
        }
        localizeRef.current = localizeMap;
        map.once('load', () => {
          styleReady = true;
          localizeMap();
        });
        // Labels stay independent during zoom, pan, rotation and resizing.
        // Only their screen offsets move; municipal fills remain geographic.
        map.on('move', positionLabels);
        map.on('resize', positionLabels);
        map.on('load', positionLabels);
        document.fonts?.addEventListener('loadingdone', positionLabels);
        map.on('load', updateHighlights);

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
            container.current.dataset.moving = 'false';
            container.current.dataset.center = map
              .getCenter()
              .toArray()
              .join(',');
            container.current.dataset.zoom = String(map.getZoom());
            container.current.dataset.pitch = String(map.getPitch());
            container.current.dataset.bearing = String(map.getBearing());
          }
        }
        map.on('movestart', () => {
          if (container.current) container.current.dataset.moving = 'true';
        });
        map.on('moveend', recordCamera);
        recordCamera();
        positionLabels();
        const observer = new ResizeObserver(() => {
          const attribution = container.current?.querySelector(
            '.maplibregl-ctrl-attrib',
          );
          container.current
            ?.closest<HTMLElement>('.home-screen')
            ?.style.setProperty(
              '--map-attribution-height',
              `${attribution?.getBoundingClientRect().height ?? 28}px`,
            );
          const counter = container.current
            ?.closest('.travel-map')
            ?.querySelector('.travel-map__counter');
          container.current
            ?.closest<HTMLElement>('.home-screen')
            ?.style.setProperty(
              '--map-counter-height',
              `${counter?.getBoundingClientRect().height ?? 44}px`,
            );
          map.resize();
          positionLabels();
        });
        observer.observe(container.current);
        const header = container.current
          .closest('.journal-site')
          ?.querySelector('.site-header');
        if (header) observer.observe(header);
        const pollDock = container.current
          .closest('.home-screen')
          ?.querySelector('.home-polls');
        if (pollDock) observer.observe(pollDock);
        for (const tool of container.current
          .closest('.journal-site')
          ?.querySelectorAll(
            '.map-search, .map-trip-picker, .header-account__items, .travel-map__counter, .maplibregl-ctrl-attrib',
          ) ?? [])
          observer.observe(tool);
        dispose = () => {
          cancelArrival();
          cancelAnimationFrame(labelFrame);
          document.fonts?.removeEventListener('loadingdone', positionLabels);
          observer.disconnect();
          openPopup?.remove();
          for (const marker of markers) marker.remove();
          map.remove();
          localizeRef.current = null;
          updateReadingRef.current = null;
          mapRef.current = null;
          selectPlaceRef.current = null;
          showLatestRef.current = null;
          selectTripRef.current = null;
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
  }, [mapData]);

  const normalizedQuery = query.trim().toLocaleLowerCase(locale);
  const matches = places
    .filter((place) =>
      [place.name, place.region, countryName(place.countryCode, locale)].some(
        (value) => value?.toLocaleLowerCase(locale).includes(normalizedQuery),
      ),
    )
    .slice(0, 8);
  const hasLatestLocations = Boolean(
    latestStory?.places.some((latestPlace) =>
      places.some((place) => place.id === latestPlace.id),
    ),
  );

  return (
    <section
      className="travel-map"
      aria-label={translate(locale, 'interactiveMap')}
    >
      <MapVisitCounter
        count={places.length}
        locale={locale}
        latestStory={latestStory}
        hasLocations={hasLatestLocations && status !== 'failed'}
        ready={status === 'ready'}
        onShowLatest={() => {
          showLatestRef.current?.();
          setSearchOpen(false);
          setTripPickerOpen(false);
          setQuery('');
        }}
      />
      <div
        className="map-search"
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setSearchOpen(false);
            setTripPickerOpen(false);
            if (tripPickerOpen) tripToggleRef.current?.focus();
          }
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            setSearchOpen(false);
            setTripPickerOpen(false);
          }
        }}
      >
        <input
          type="search"
          aria-label={translate(locale, 'searchPlaces')}
          placeholder={translate(locale, 'searchCity')}
          value={query}
          onFocus={() => {
            setSearchOpen(true);
            setTripPickerOpen(false);
          }}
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
        {trips.length > 0 ? (
          <>
            <button
              type="button"
              className="map-trip-toggle"
              ref={tripToggleRef}
              aria-label={translate(locale, 'mapTrip')}
              aria-expanded={tripPickerOpen}
              aria-controls={tripPickerId}
              onClick={() => {
                setTripPickerOpen((open) => !open);
                setSearchOpen(false);
              }}
            >
              <svg
                aria-hidden="true"
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              >
                <circle cx="6" cy="5" r="2" />
                <circle cx="18" cy="19" r="2" />
                <path d="M6 7v7a5 5 0 0 0 5 5h5M18 17V10a5 5 0 0 0-5-5h-2" />
              </svg>
            </button>
            <label
              className="map-trip-picker"
              id={tripPickerId}
              data-open={tripPickerOpen}
            >
              <span className="sr-only">{translate(locale, 'mapTrip')}</span>
              <select
                value={selectedTripId}
                onChange={(event) => {
                  selectTripRef.current?.(event.target.value, true);
                  setTripPickerOpen(false);
                }}
              >
                <option value="">{translate(locale, 'allMapTrips')}</option>
                {trips.map((trip) => (
                  <option key={trip.id} value={trip.id}>
                    {trip.title}
                  </option>
                ))}
              </select>
              {selectedTripId ? (
                <small>
                  {translate(locale, 'mapTripStops', {
                    count: new Set(
                      trips.find((trip) => trip.id === selectedTripId)?.stops,
                    ).size,
                  })}
                </small>
              ) : null}
            </label>
          </>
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
