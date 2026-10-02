'use client';

import { useRef, useState } from 'react';

import type { PollBuilderPlace } from '@/lib/polls/admin-dal';
import { montrealDateTimeToUtc } from '@/lib/polls/time';

type BuilderOption = {
  key: number;
  label: string;
  placeId: string;
};

export function PollBuilder({
  action,
  places,
}: {
  action: (formData: FormData) => Promise<void>;
  places: PollBuilderPlace[];
}) {
  const nextKey = useRef(2);
  const [closesAtLocal, setClosesAtLocal] = useState('');
  const [options, setOptions] = useState<BuilderOption[]>([
    { key: 0, label: '', placeId: '' },
    { key: 1, label: '', placeId: '' },
  ]);
  const closesAt = closesAtLocal
    ? (montrealDateTimeToUtc(closesAtLocal) ?? '')
    : '';

  function updateOption(
    key: number,
    field: 'label' | 'placeId',
    value: string,
  ) {
    setOptions((current) =>
      current.map((option) =>
        option.key === key ? { ...option, [field]: value } : option,
      ),
    );
  }

  function addOption() {
    setOptions((current) => [
      ...current,
      { key: nextKey.current++, label: '', placeId: '' },
    ]);
  }

  function removeOption(key: number) {
    setOptions((current) => current.filter((option) => option.key !== key));
  }

  return (
    <form className="poll-builder" action={action}>
      <div className="poll-builder__copy">
        <label htmlFor="poll-question">Question</label>
        <input
          id="poll-question"
          name="question"
          type="text"
          required
          maxLength={240}
          placeholder="Where should I go next?"
        />

        <label htmlFor="poll-description">A little context (optional)</label>
        <textarea
          id="poll-description"
          name="description"
          rows={4}
          maxLength={2000}
          placeholder="A day trip, a food stop, or the next longer journey…"
        />

        <label htmlFor="poll-closes-at">Close voting (optional)</label>
        <input
          id="poll-closes-at"
          type="datetime-local"
          value={closesAtLocal}
          onChange={(event) => {
            const value = event.target.value;
            setClosesAtLocal(value);
            event.target.setCustomValidity(
              value && !montrealDateTimeToUtc(value)
                ? 'Choose a valid Montreal time. This hour may not exist during the daylight-saving change.'
                : '',
            );
          }}
        />
        <input name="closesAt" type="hidden" value={closesAt} />
        <small>Montreal time (EST in winter, EDT in summer).</small>
      </div>

      <fieldset className="poll-builder__options">
        <legend>Destinations</legend>
        <p>Use 2–8 choices. Linking a place is optional.</p>

        {options.map((option, index) => (
          <div className="poll-builder__option" key={option.key}>
            <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
            <div>
              <label htmlFor={`poll-option-${option.key}`}>
                Option {index + 1}
              </label>
              <input
                id={`poll-option-${option.key}`}
                name="optionLabel"
                type="text"
                required
                maxLength={120}
                value={option.label}
                onChange={(event) =>
                  updateOption(option.key, 'label', event.target.value)
                }
                placeholder="Nara"
              />
            </div>
            <div>
              <label htmlFor={`poll-place-${option.key}`}>
                Linked place for option {index + 1}
              </label>
              <select
                id={`poll-place-${option.key}`}
                name="optionPlaceId"
                value={option.placeId}
                onChange={(event) =>
                  updateOption(option.key, 'placeId', event.target.value)
                }
              >
                <option value="">No place link</option>
                {places.map((place) => (
                  <option key={place.id} value={place.id}>
                    {place.name}
                    {place.region ? `, ${place.region}` : ''} ·{' '}
                    {place.countryCode}
                  </option>
                ))}
              </select>
            </div>
            {options.length > 2 ? (
              <button
                className="text-button text-button--danger"
                type="button"
                onClick={() => removeOption(option.key)}
                aria-label={`Remove option ${index + 1}`}
              >
                Remove
              </button>
            ) : null}
          </div>
        ))}

        <div className="poll-builder__controls">
          {options.length < 8 ? (
            <button
              className="secondary-button"
              type="button"
              onClick={addOption}
            >
              Add another choice
            </button>
          ) : null}
          <button className="primary-button" type="submit">
            Open poll
          </button>
        </div>
      </fieldset>
    </form>
  );
}
