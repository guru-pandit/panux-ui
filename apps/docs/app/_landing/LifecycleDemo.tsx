'use client';

import { Button } from '@panux-ui/react/button';
import { useId, useRef, useState } from 'react';
import { useAnnouncerText, useObservedAttribute, useObservedHeight } from './liveDom';
import styles from './landing.module.css';

const PENDING_LABEL = 'Saving…';
const SUCCESS_LABEL = 'Saved';
const ERROR_LABEL = 'Save failed';

type Outcome = 'succeed' | 'fail';

function Chip({ name, value }: { name: string; value: string }) {
  return (
    <li className={styles.chipStatus}>
      {/* Token and attribute names are code, so they stay left to right in RTL. */}
      <code className={styles.chipName} dir="ltr">
        {name}
      </code>
      <span className={styles.chipValue}>{value}</span>
    </li>
  );
}

/**
 * The hero stage: a real `Button` with an `onAction` that settles after a
 * short delay, shown big on a soft surface with a status strip beneath it.
 * Every value in the strip is read back from the live DOM (the button's own
 * `data-state` and `aria-busy` attributes, its rendered height, and the text in
 * the polite live region that `announce()` writes), so the strip reports what
 * the element does. Nothing runs on its own: the action starts when the button
 * is pressed, and the next result (success or failure) is the visitor's choice.
 */
export function LifecycleDemo({ delayMs = 1200 }: { delayMs?: number }) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const outcomeRef = useRef<Outcome>('succeed');
  const [outcome, setOutcome] = useState<Outcome>('succeed');
  const groupId = useId();

  const dataState = useObservedAttribute(buttonRef, 'data-state') ?? 'idle';
  const ariaBusy = useObservedAttribute(buttonRef, 'aria-busy');
  const height = useObservedHeight(buttonRef);
  const announced = useAnnouncerText();

  const choose = (next: Outcome) => {
    outcomeRef.current = next;
    setOutcome(next);
  };

  const runAction = async () => {
    await new Promise<void>((resolve) => setTimeout(resolve, delayMs));
    if (outcomeRef.current === 'fail') throw new Error('The demo action was set to fail.');
  };

  return (
    <div className={styles.stage}>
      <div className={styles.stageButton}>
        <Button
          ref={buttonRef}
          size="lg"
          onAction={runAction}
          pendingLabel={PENDING_LABEL}
          successLabel={SUCCESS_LABEL}
          errorLabel={ERROR_LABEL}
          resetAfter={2400}
        >
          Save changes
        </Button>
      </div>

      <fieldset className={styles.segmented}>
        <legend className={styles.segmentedLegend}>Result of the next press</legend>
        <div className={styles.segmentedTrack}>
          <label className={styles.segment} htmlFor={`${groupId}-succeed`}>
            <input
              className={styles.segmentInput}
              id={`${groupId}-succeed`}
              type="radio"
              name={`${groupId}-outcome`}
              checked={outcome === 'succeed'}
              onChange={() => choose('succeed')}
            />
            <span className={styles.segmentFace}>Succeed</span>
          </label>
          <label className={styles.segment} htmlFor={`${groupId}-fail`}>
            <input
              className={styles.segmentInput}
              id={`${groupId}-fail`}
              type="radio"
              name={`${groupId}-outcome`}
              checked={outcome === 'fail'}
              onChange={() => choose('fail')}
            />
            <span className={styles.segmentFace}>Fail</span>
          </label>
        </div>
      </fieldset>

      <ul className={styles.status} aria-label="What the button exposes right now">
        <Chip name="data-state" value={dataState} />
        <Chip name="aria-busy" value={ariaBusy ?? 'absent'} />
        <Chip
          name="--panux-control-height-lg"
          value={height === null ? 'measuring' : `${height}px`}
        />
        <Chip
          name="polite announcer"
          value={announced === '' ? 'empty' : `"${announced}"`}
        />
      </ul>
    </div>
  );
}
