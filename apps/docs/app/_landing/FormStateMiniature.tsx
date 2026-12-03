'use client';

import { Form } from '@panux-ui/react/form';
import styles from './landing.module.css';

const noop = () => {};

/**
 * A real `Form.Root` with its `state` forced to `pending` and a real
 * `Form.Submit` that follows it. It is inert: it illustrates that the submit
 * button takes the form's lifecycle state, it is not a control: it has no label
 * and announces nothing, because an inert form is never seen by a screen reader. A client island
 * because `Form` reads context and takes a handler; it imports the `form`
 * subpath, never the barrel.
 */
export function FormStateMiniature() {
  return (
    <figure className={styles.formMini}>
      <div inert>
        <Form.Root state="pending" onAction={noop}>
          <Form.Submit size="sm">Save</Form.Submit>
        </Form.Root>
      </div>
      <figcaption className={styles.visualCaption}>Form.Submit, from the form&apos;s pending state</figcaption>
    </figure>
  );
}
