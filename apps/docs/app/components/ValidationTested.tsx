import { loadTestedLibraries, type TestedLibrary } from '../../lib/validationTested';

/**
 * The "What is tested" list of the Validation guide. A Server Component with no
 * directive: it reads the package manifests at build time (lib/validationTested.ts),
 * so a version bump changes the page and nothing is typed by hand.
 */
export function ValidationTestedList({ libraries }: { libraries: TestedLibrary[] }) {
  return (
    <ul>
      {libraries.map((library) => (
        <li key={library.name}>
          <code>{library.name}</code> <code>{library.range}</code> (installed {library.installed}):{' '}
          {library.role === 'adapter'
            ? 'the adapter tests'
            : 'the React Hook Form recipe, run by the live form on this page'}
        </li>
      ))}
    </ul>
  );
}

export function ValidationTestedLibraries() {
  return <ValidationTestedList libraries={loadTestedLibraries()} />;
}
