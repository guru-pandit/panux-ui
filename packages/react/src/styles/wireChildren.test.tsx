import { render } from '@testing-library/react';
import { Fragment, type ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { wireChildren } from './wireChildren';

const Part = ({ tag }: { tag?: string }) => <i data-part="" data-tag={tag} />;

const tag = (element: ReactElement) =>
  element.type === Part ? <Part tag="wired" /> : element;

function markup(node: React.ReactNode) {
  const { container } = render(<div>{wireChildren(node, tag)}</div>);
  return (container.firstElementChild as HTMLElement).innerHTML;
}

describe('wireChildren', () => {
  it('visits direct element children and leaves text, numbers and null alone', () => {
    expect(markup(['a', 1, null, <Part key="p" />, <b key="b" />])).toBe(
      'a1<i data-part="" data-tag="wired"></i><b></b>',
    );
  });

  it('looks through one Fragment and no further', () => {
    expect(
      markup(
        <>
          <Part />
          <Fragment>
            <Part />
          </Fragment>
          <span>
            <Part />
          </span>
        </>,
      ),
    ).toBe(
      '<i data-part="" data-tag="wired"></i><i data-part=""></i><span><i data-part=""></i></span>',
    );
  });

  it('does not look through a Fragment when told not to', () => {
    const { container } = render(
      <div>
        {wireChildren(
          <>
            <Part />
          </>,
          tag,
          false,
        )}
      </div>,
    );
    expect((container.firstElementChild as HTMLElement).innerHTML).toBe('<i data-part=""></i>');
  });

  it('visits no Fragment itself and passes the visit result through', () => {
    const seen: unknown[] = [];
    wireChildren(
      <>
        <Part />
      </>,
      (element) => {
        seen.push(element.type);
        return element;
      },
    );
    expect(seen).toEqual([Part]);
  });
});
