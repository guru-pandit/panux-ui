import reactPackage from '../../../packages/react/package.json';

/**
 * The published version of `@panux-ui/react`, read from its package.json when
 * the docs are built (never typed here). It is `0.0.0` until versioning starts
 * and `0.1.0-alpha.0` once the alpha pre-release mode is entered.
 */
export const REACT_VERSION: string = reactPackage.version;

/** The release stage shown beside the version. */
export const RELEASE_STAGE = 'alpha';
