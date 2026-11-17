'use client';

import { Button } from '@panux-ui/react/button';
import { useId, useRef, useState } from 'react';
import { useAnnouncerText, useObservedAttribute, useObservedHeight } from './liveDom';
import styles from './landing.module.css';

const PENDING_LABEL = 'Saving…';
const SUCCESS_LABEL = 'Saved';
const ERROR_LABEL = 'Save failed';

type Outcome = 'succeed' | 'fail';

/**
 * A line-diagram leader drawn between a callout label and the specimen frame:
 * a tick at the label end, a hairline, a dot at the frame end. Decorative.
 */
function Leader() {
  return (
    <svg className={styles.leader} aria-hidden="true" focusable="false" height="16">
      <line className={styles.leaderTick} x1="0.5" y1="3" x2="0.5" y2="13" />
      <line className={styles.leaderLine} x1="0" y1="8" x2="100%" y2="8" />
      <circle className={styles.leaderDot} cx="100%" cy="8" r="3" />
    </svg>
  );
}

function Callout({
  name,
  value,
  note,
  end,
}: {
  name: string;
  value: string;
  note?: string;
  /** True when the callout sits in the second grid column. */
  end?: boolean;
}) {
  return (
    <li className={end ? `${styles.callout} ${styles.calloutEnd}` : styles.callout}>
      <span className={styles.calloutText}>
        <code className={styles.calloutName}>{name}</code>
        <span className={styles.calloutValue}>{value}</span>
        {note ? <span className={styles.calloutNote}>{note}</span> : null}
      </span>
      <Leader />
    </li>
  );
}

/**
 * The hero specimen: a real `Button` with an `onAction` that settles after a
 * short delay, framed by anatomy callouts. Every value in a callout is read
 * back from the live DOM (the button's own `data-state` and `aria-busy`
 * attributes, its rendered height, and the text in the polite live region that
 * `announce()` writes), so the diagram reports what the element does. Nothing
 * runs on its own: the action starts when the button is pressed, and the next
 * result (success or failure) is the visitor's choice.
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
    <div className={styles.lifecycle}>
      <div className={styles.specimen}>
        <span className={styles.specimenCorner} aria-hidden="true" />
        <Button
          ref={buttonRef}
          onAction={runAction}
          pendingLabel={PENDING_LABEL}
          successLabel={SUCCESS_LABEL}
          errorLabel={ERROR_LABEL}
          resetAfter={2400}
        >
          Save changes
        </Button>
      </div>

      <fieldset className={styles.outcome}>
        <legend className={styles.outcomeLegend}>Result of the next press</legend>
        <label className={styles.outcomeOption} htmlFor={`${groupId}-succeed`}>
          <input
            id={`${groupId}-succeed`}
            type="radio"
            name={`${groupId}-outcome`}
            checked={outcome === 'succeed'}
            onChange={() => choose('succeed')}
          />
          Succeed
        </label>
        <label className={styles.outcomeOption} htmlFor={`${groupId}-fail`}>
          <input
            id={`${groupId}-fail`}
            type="radio"
            name={`${groupId}-outcome`}
            checked={outcome === 'fail'}
            onChange={() => choose('fail')}
          />
          Fail
        </label>
      </fieldset>

      <ul className={styles.callouts} aria-label="What the button exposes right now">
        <Callout name="data-state" value={dataState} note="Read from the element." />
        <Callout
          name="aria-busy"
          value={ariaBusy ?? 'absent'}
          note="Set while the action is pending."
        />
        <Callout
          name="--panux-control-height-md"
          value={height === null ? 'measuring' : `${height}px`}
          note="Token behind the button height, measured."
          end
        />
        <Callout
          name="polite announcer"
          value={announced === '' ? 'empty' : `"${announced}"`}
          note={`Messages: "${PENDING_LABEL}", "${SUCCESS_LABEL}", "${ERROR_LABEL}".`}
          end
        />
      </ul>
    </div>
  );
}
