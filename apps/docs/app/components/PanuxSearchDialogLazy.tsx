'use client';

import {
  Component,
  Suspense,
  lazy,
  useState,
  type ComponentType,
  type LazyExoticComponent,
  type ReactNode,
} from 'react';
import type { PanuxSearchDialogProps } from './PanuxSearchDialog';

/**
 * The lazy boundary for the docs search dialog. `app/layout.tsx` imports only
 * this file, so Fumadocs' dialog module and `PanuxSearchDialog` stay out of the
 * first-load JavaScript of every page and are fetched the first time search is
 * opened (the layout also passes `preload: false`, otherwise Fumadocs' provider
 * would mount the dialog straight after hydration). The Orama runtime is a
 * further dynamic import inside the dialog itself.
 *
 * The boundary brings its own `Suspense` (it does not rely on the one inside
 * Fumadocs' `SearchProvider`) and an error boundary: if the dialog chunk, or the
 * Orama chunk it loads, fails to download, search renders nothing instead of
 * taking the page down. `React.lazy` remembers a rejection for good, so the
 * lazy component is rebuilt on the next `open` change after a failure; the
 * next Cmd+K (or trigger press) therefore tries the download again.
 */

interface DialogModule {
  PanuxSearchDialog: ComponentType<PanuxSearchDialogProps>;
}

interface BoundaryProps {
  /** Changes whenever the dialog is opened or closed; a change after a failure asks for a retry. */
  open: boolean;
  onRetry: () => void;
  children: ReactNode;
}

class ChunkErrorBoundary extends Component<BoundaryProps, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidUpdate(previous: BoundaryProps) {
    if (this.state.failed && previous.open !== this.props.open) {
      this.props.onRetry();
      this.setState({ failed: false });
    }
  }

  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Builds the lazy dialog around `load`; exported so tests can drive a failing loader. */
export function createLazySearchDialog(load: () => Promise<DialogModule>) {
  const makeLazy = () => lazy(() => load().then((module) => ({ default: module.PanuxSearchDialog })));

  return function LazySearchDialog(props: PanuxSearchDialogProps) {
    const [Dialog, setDialog] = useState<LazyExoticComponent<ComponentType<PanuxSearchDialogProps>>>(makeLazy);
    return (
      <ChunkErrorBoundary open={props.open} onRetry={() => setDialog(makeLazy)}>
        <Suspense fallback={null}>
          <Dialog {...props} />
        </Suspense>
      </ChunkErrorBoundary>
    );
  };
}

export const PanuxSearchDialogLazy = createLazySearchDialog(() => import('./PanuxSearchDialog'));
