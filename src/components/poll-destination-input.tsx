'use client';

import type { PollBuilderPlace } from '@/lib/polls/admin-dal';
import {
  matchingPollPlace,
  pollPlaceSuggestions,
} from '@/lib/polls/place-matching';

export function PollDestinationInput({
  id,
  label,
  value,
  placeId,
  places,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  placeId: string;
  places: PollBuilderPlace[];
  onChange: (value: string, placeId: string) => void;
}) {
  const listId = `${id}-places`;
  const suggestions = pollPlaceSuggestions(places);

  return (
    <div className="poll-destination-input">
      <label htmlFor={id}>{label}</label>
      <input type="hidden" name="optionPlaceId" value={placeId} />
      <input
        id={id}
        name="optionLabel"
        type="text"
        list={listId}
        autoComplete="off"
        required
        maxLength={120}
        value={value}
        onChange={(event) => {
          const typed = event.target.value;
          const selection = suggestions.find(
            (suggestion) => suggestion.value === typed,
          );
          onChange(
            selection?.place.name ?? typed,
            selection?.place.id ?? matchingPollPlace(typed, places) ?? '',
          );
        }}
      />
      <datalist id={listId}>
        {suggestions.map(({ place, value: suggestion }) => (
          <option
            key={place.id}
            value={suggestion}
            label={[place.region, place.countryCode]
              .filter(Boolean)
              .join(' · ')}
          />
        ))}
      </datalist>
    </div>
  );
}
