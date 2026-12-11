import Link from 'fumadocs-core/link';
import { warningsData, type WarningGroup } from '../../lib/warnings';
import { Inline } from './ReferenceLists';
import styles from './Reference.module.css';

/*
 * Server components for the Warnings reference page (/docs/contract/warnings).
 * Both read `.generated/warnings.json`; no id or sentence is typed here. The MDX
 * page supplies one `##` heading per group (so the right-rail contents list has
 * them) and docs tests require those headings to equal the group names in the data.
 */

/** The `##` headings the page needs: the group names, in order. */
export const warningGroupNames: string[] = warningsData.groups.map((group) => group.name);

/** The build-time note, with the counts the page states. */
export function WarningsNote() {
  const { counts } = warningsData;
  return (
    <div className={`not-prose ${styles.note}`}>
      <p>
        <span className={styles.noteLabel}>Generated at build</span> from every <code>warnOnce</code> call in{' '}
        <code>packages/core/src</code> and <code>packages/react/src</code>: {counts.ids} ids in {counts.groups} groups. The ids
        are read from the code, so a warning the library adds or drops changes this page on the next build.
      </p>
    </div>
  );
}

function GroupLinks({ group }: { group: WarningGroup }) {
  if (group.links.length === 0) return group.note ? <p>{group.note}</p> : null;
  return (
    <p>
      Docs:{' '}
      {group.links.map((link, index) => (
        <span key={link.href}>
          {index > 0 ? ', ' : ''}
          <Link href={link.href}>{link.label}</Link>
        </span>
      ))}
    </p>
  );
}

/** The warnings of one group, by group name: id, when it fires, why it matters, how to fix it. */
export function WarningsReference({ group: name }: { group: string }) {
  const group = warningsData.groups.find((g) => g.name === name);
  if (!group) return <p className={styles.empty}>No warning is listed for {name}.</p>;
  return (
    <div>
      <GroupLinks group={group} />
      {group.warnings.map((warning) => (
        <div key={warning.id}>
          <h3 id={warning.id.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase()} className={styles.componentHeading}>
            <code>{warning.id}</code>
          </h3>
          <dl className={styles.facts}>
            <dt>Fires when</dt>
            <dd>
              <Inline text={warning.when} />
            </dd>
            <dt>Why it matters</dt>
            <dd>
              <Inline text={warning.why} />
            </dd>
            <dt>How to fix</dt>
            <dd>
              <Inline text={warning.fix} />
            </dd>
            {warning.variants ? (
              <>
                <dt>Ids</dt>
                <dd>
                  {warning.variants.map((variant, index) => (
                    <span key={variant}>
                      {index > 0 ? ', ' : ''}
                      <code>{variant}</code>
                    </span>
                  ))}
                </dd>
              </>
            ) : null}
          </dl>
        </div>
      ))}
    </div>
  );
}
