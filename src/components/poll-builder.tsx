'use client';

import { useRef, useState } from 'react';

import type { PollBuilderPlace } from '@/lib/polls/admin-dal';
import { PollDestinationInput } from './poll-destination-input';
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
  const [closingDate, setClosingDate] = useState('');
  const [options, setOptions] = useState<BuilderOption[]>([
    { key: 0, label: '', placeId: '' },
    { key: 1, label: '', placeId: '' },
  ]);
  const closesAt = closingDate
    ? (montrealDateTimeToUtc(`${closingDate}T23:59`) ?? '')
    : '';

  function updateOption(key: number, label: string, placeId: string) {
    setOptions((current) =>
      current.map((option) =>
        option.key === key ? { ...option, label, placeId } : option,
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
        />

        <label htmlFor="poll-description">A little context (optional)</label>
        <textarea
          id="poll-description"
          name="description"
          rows={4}
          maxLength={2000}
        />

        <label htmlFor="poll-closes-at">Close voting (optional)</label>
        <input
          id="poll-closes-at"
          type="date"
          value={closingDate}
          onChange={(event) => {
            const value = event.target.value;
            setClosingDate(value);
            event.target.setCustomValidity(
              value && !montrealDateTimeToUtc(`${value}T23:59`)
                ? 'Choose a valid closing date.'
                : '',
            );
          }}
        />
        <input name="closesAt" type="hidden" value={closesAt} />
        <small>11:59 PM Montreal time.</small>
      </div>

      <fieldset className="poll-builder__options">
        <legend>Destinations</legend>
        <p>Use 2–8 choices.</p>

        {options.map((option, index) => (
          <div className="poll-builder__option" key={option.key}>
            <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
            <PollDestinationInput
              id={`poll-option-${option.key}`}
              label={`Option ${index + 1}`}
              value={option.label}
              placeId={option.placeId}
              places={places}
              onChange={(label, placeId) =>
                updateOption(option.key, label, placeId)
              }
            />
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
