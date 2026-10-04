'use client';

import { useState } from 'react';
import { saveCustomSectionLocationAction } from '@/app/admin/posts/actions';
import {
  CustomLocationMap,
  type LocationCoordinates,
} from './custom-location-map';

export function CustomLocationForm({
  postId,
  sectionId,
  suggestedName,
}: {
  postId: string;
  sectionId: string;
  suggestedName: string;
}) {
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const value: LocationCoordinates | null =
    latitude.trim() &&
    longitude.trim() &&
    Number.isFinite(Number(latitude)) &&
    Number.isFinite(Number(longitude)) &&
    Math.abs(Number(latitude)) <= 90 &&
    Math.abs(Number(longitude)) <= 180
      ? { latitude: Number(latitude), longitude: Number(longitude) }
      : null;

  function select(coordinates: LocationCoordinates) {
    setLatitude(coordinates.latitude.toFixed(5));
    setLongitude(coordinates.longitude.toFixed(5));
  }

  return (
    <form
      className="custom-location-form"
      action={saveCustomSectionLocationAction}
    >
      <input type="hidden" name="postId" value={postId} />
      <input type="hidden" name="sectionId" value={sectionId} />
      <div className="custom-location-fields">
        <label>
          Place name
          <input
            name="name"
            required
            maxLength={100}
            defaultValue={suggestedName}
          />
        </label>
        <label>
          Region <small>optional</small>
          <input name="region" maxLength={100} />
        </label>
        <label>
          Country (2-letter code)
          <input
            name="countryCode"
            required
            minLength={2}
            maxLength={2}
            pattern="[A-Za-z]{2}"
            defaultValue="JP"
            autoCapitalize="characters"
          />
        </label>
      </div>
      <p className="location-search-message">
        Choose an approximate city-level spot, not a private address. Click the
        map or drag the pin.
      </p>
      <CustomLocationMap value={value} onChange={select} />
      <div className="custom-location-coordinates">
        <label>
          Latitude
          <input
            name="latitude"
            type="number"
            inputMode="decimal"
            step="any"
            min="-90"
            max="90"
            required
            value={latitude}
            onChange={(event) => setLatitude(event.target.value)}
          />
        </label>
        <label>
          Longitude
          <input
            name="longitude"
            type="number"
            inputMode="decimal"
            step="any"
            min="-180"
            max="180"
            required
            value={longitude}
            onChange={(event) => setLongitude(event.target.value)}
          />
        </label>
      </div>
      <button className="secondary-button" type="submit" disabled={!value}>
        Save place
      </button>
    </form>
  );
}
