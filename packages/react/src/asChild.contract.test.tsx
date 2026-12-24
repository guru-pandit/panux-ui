import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  CheckboxControl as CoreCheckboxControl,
  CheckboxGroup as CoreCheckboxGroup,
  CheckboxIndicator as CoreCheckboxIndicator,
  CheckboxInput as CoreCheckboxInput,
  CheckboxLabel as CoreCheckboxLabel,
  CheckboxRoot as CoreCheckboxRoot,
} from '@panux-ui/core/checkbox';
import {
  RadioControl as CoreRadioControl,
  RadioGroup as CoreRadioGroup,
  RadioIndicator as CoreRadioIndicator,
  RadioInput as CoreRadioInput,
  RadioItem as CoreRadioItem,
  RadioLabel as CoreRadioLabel,
} from '@panux-ui/core/radio-group';
import { Slot } from '@panux-ui/core/slot';
import {
  SwitchControl as CoreSwitchControl,
  SwitchInput as CoreSwitchInput,
  SwitchLabel as CoreSwitchLabel,
  SwitchRoot as CoreSwitchRoot,
  SwitchThumb as CoreSwitchThumb,
} from '@panux-ui/core/switch';
import {
  createContext,
  createRef,
  forwardRef,
  useContext,
  cloneElement,
  isValidElement,
  type ComponentType,
  type CSSProperties,
  type ReactElement,
} from 'react';
import ts from 'typescript';
import { describe, expect, it, vi } from 'vitest';
import { AspectRatio } from './AspectRatio/AspectRatio';
import { Bleed } from './Bleed/Bleed';
import { BlockquoteCaption, BlockquoteContent, BlockquoteRoot } from './Blockquote/Blockquote';
import { Box } from './Box/Box';
import { Button } from './Button/Button';
import {
  CheckboxControl,
  CheckboxGroup,
  CheckboxIndicator,
  CheckboxInput,
  CheckboxLabel,
  CheckboxRoot,
} from './Checkbox/Checkbox';
import { Center } from './Center/Center';
import {
  RadioControl,
  RadioGroup,
  RadioIndicator,
  RadioInput,
  RadioItem,
  RadioLabel,
} from './Radio/Radio';
import {
  SwitchControl,
  SwitchInput,
  SwitchLabel,
  SwitchRoot,
  SwitchThumb,
} from './Switch/Switch';
import { CloseButton } from './CloseButton/CloseButton';
import { Code } from './Code/Code';
import { Container } from './Container/Container';
import { Em } from './Em/Em';
import { FieldDescription, FieldError, FieldLabel, FieldRoot } from './Field/Field';
import {
  FieldsetDescription,
  FieldsetError,
  FieldsetLegend,
  FieldsetRoot,
} from './Fieldset/Fieldset';
import { FormRoot, FormSubmit } from './Form/Form';
import { Flex } from './Flex/Flex';
import { Float } from './Float/Float';
import { Grid } from './Grid/Grid';
import { Group } from './Group/Group';
import { Heading } from './Heading/Heading';
import { IconButton } from './IconButton/IconButton';
import { Input } from './Input/Input';
import { SegmentedControlItem, SegmentedControlRoot } from './SegmentedControl/SegmentedControl';
import {
  SelectContent,
  SelectGroup,
  SelectIcon,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectLabel,
  SelectRoot,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  SelectViewport,
} from './Select/Select';
import { SliderRange, SliderRoot, SliderThumb, SliderTrack } from './Slider/Slider';
import { NativeSelect } from './NativeSelect/NativeSelect';
import {
  NumberInputDecrement,
  NumberInputIncrement,
  NumberInputInput,
  NumberInputRoot,
} from './NumberInput/NumberInput';
import { Textarea } from './Textarea/Textarea';
import {
  CardBody,
  CardDescription,
  CardFooter,
  CardHeader,
  CardRoot,
  CardTitle,
} from './Card/Card';
import { DataListItem, DataListLabel, DataListRoot, DataListValue } from './DataList/DataList';
import {
  AlertCloseButton,
  AlertDescription,
  AlertIcon,
  AlertRoot,
  AlertTitle,
} from './Alert/Alert';
import { Icon } from './Icon/Icon';
import {
  ProgressIndicator,
  ProgressLabel,
  ProgressRoot,
  ProgressTrack,
  ProgressValueText,
} from './Progress/Progress';
import { Skeleton } from './Skeleton/Skeleton';
import { Spinner } from './Spinner/Spinner';
import { Kbd } from './Kbd/Kbd';
import { Link } from './Link/Link';
import {
  TableBody,
  TableCaption,
  TableCell,
  TableEmpty,
  TableError,
  TableFooter,
  TableHeader,
  TableHeaderCell,
  TableLoading,
  TableRoot,
  TableRow,
  TableScrollArea,
  TableSortButton,
} from './Table/Table';
import { ListIndicator, ListItem, ListRoot } from './List/List';
import { Mark } from './Mark/Mark';
import { Prose } from './Prose/Prose';
import { proseRecipe } from './Prose/Prose.css';
import { SimpleGrid } from './SimpleGrid/SimpleGrid';
import { Stack } from './Stack/Stack';
import { TagGroup, TagLabel, TagRemoveButton, TagRoot } from './Tag/Tag';
import { Text } from './Text/Text';
import { Wrap } from './Wrap/Wrap';
import { coreElementsRendered } from './test-utils';

/**
 * Library-wide asChild contract (.claude/context/testing-strategy.md): under
 * asChild, a child that declares className, style, data-*, aria-*, or a
 * handler as undefined (or null) must not erase the component's own value.
 * Slot's mergeProps owns that rule (see packages/core/src/Slot/Slot.test.tsx);
 * this matrix proves every asChild component actually inherits it. A new
 * asChild component adds a row to the table below, and the completeness guard
 * at the end of the file fails until it does.
 */
type AnyComponent = ComponentType<Record<string, unknown>>;

interface Row {
  C: AnyComponent;
  props: Record<string, unknown>;
  /**
   * The aria-label the element must carry when the probe passes
   * aria-label="probe". It is 'probe' unless the component owns the attribute:
   * IconButton and CloseButton set aria-label from their required `label`. It is
   * `null` when the element must NOT carry it: a Slider.Thumb sends the label to
   * the hidden input inside it.
   */
  ariaLabel?: string | null;
  /**
   * Wraps the rendered element, for a part that only works inside its Root (a
   * Field part inside a Field root, a Fieldset legend inside a fieldset). The
   * wrapper is applied to every render the row makes.
   */
  wrap?: (node: ReactElement) => ReactElement;
  /**
   * A void element (Input renders an input) cannot take children, so the plain
   * render of the matrix passes none. The asChild renders still pass the child element.
   */
  childless?: boolean;
}

const place = (wrap: Row['wrap'], node: ReactElement): ReactElement => (wrap ? wrap(node) : node);

/**
 * Fixture rows that prove the `wrap` capability today (no react Field part
 * exists yet): a synthetic compound whose Part throws outside its Root, like
 * the real parts will. They run through the same matrix as the real table but
 * are NOT part of it, so the completeness guard (which compares the real table
 * with the real source directories) never sees them. A real Forms part adds its
 * row to `table` with a `wrap` of its own Root.
 */
const FixtureContext = createContext(false);
const FixturePart = forwardRef<HTMLSpanElement, { asChild?: boolean }>(function FixturePart(
  { asChild, ...rest },
  ref,
) {
  if (!useContext(FixtureContext)) throw new Error('FixturePart must be used within FixtureRoot');
  const Comp = asChild ? Slot : 'span';
  return <Comp ref={ref} className="fixture-part" data-state="open" {...rest} />;
});
const fixtureTable: Record<string, Row> = {
  'Fixture (Part inside its Root)': {
    C: FixturePart as unknown as AnyComponent,
    props: {},
    wrap: (node) => <FixtureContext.Provider value>{node}</FixtureContext.Provider>,
  },
};

const reactSwitchShell = (node: ReactElement) => (
  <SwitchRoot>
    <SwitchInput />
    {node}
  </SwitchRoot>
);

const reactRadioShell = (node: ReactElement) => (
  <RadioGroup name="g">
    <RadioItem value="a">
      <RadioInput />
      {node}
    </RadioItem>
  </RadioGroup>
);

const table: Record<string, Row> = {
  Box: { C: Box as unknown as AnyComponent, props: {} },
  Center: { C: Center as unknown as AnyComponent, props: {} },
  Container: { C: Container as unknown as AnyComponent, props: {} },
  Flex: { C: Flex as unknown as AnyComponent, props: {} },
  Stack: { C: Stack as unknown as AnyComponent, props: {} },
  Grid: { C: Grid as unknown as AnyComponent, props: {} },
  SimpleGrid: { C: SimpleGrid as unknown as AnyComponent, props: { columns: 3 } },
  Group: { C: Group as unknown as AnyComponent, props: {} },
  Wrap: { C: Wrap as unknown as AnyComponent, props: {} },
  Bleed: { C: Bleed as unknown as AnyComponent, props: {} },
  Float: { C: Float as unknown as AnyComponent, props: {} },
  AspectRatio: { C: AspectRatio as unknown as AnyComponent, props: { ratio: 2 } },
  'Text (lineClamp)': { C: Text as unknown as AnyComponent, props: { lineClamp: 2 } },
  'Text (truncate)': { C: Text as unknown as AnyComponent, props: { truncate: true } },
  'Heading (lineClamp)': { C: Heading as unknown as AnyComponent, props: { lineClamp: 2 } },
  'Heading (truncate)': { C: Heading as unknown as AnyComponent, props: { truncate: true } },
  Em: { C: Em as unknown as AnyComponent, props: {} },
  Mark: { C: Mark as unknown as AnyComponent, props: {} },
  Code: { C: Code as unknown as AnyComponent, props: {} },
  Icon: { C: Icon as unknown as AnyComponent, props: {} },
  Spinner: { C: Spinner as unknown as AnyComponent, props: {} },
  Skeleton: { C: Skeleton as unknown as AnyComponent, props: {} },
  'Progress (Root)': { C: ProgressRoot as unknown as AnyComponent, props: {} },
  'Progress (Track)': { C: ProgressTrack as unknown as AnyComponent, props: {} },
  'Progress (Indicator)': { C: ProgressIndicator as unknown as AnyComponent, props: {} },
  'Progress (Label)': { C: ProgressLabel as unknown as AnyComponent, props: {} },
  'Progress (ValueText)': { C: ProgressValueText as unknown as AnyComponent, props: {} },
  'Alert (Root)': { C: AlertRoot as unknown as AnyComponent, props: {} },
  'Alert (Icon)': { C: AlertIcon as unknown as AnyComponent, props: {} },
  'Alert (Title)': { C: AlertTitle as unknown as AnyComponent, props: {} },
  'Alert (Description)': { C: AlertDescription as unknown as AnyComponent, props: {} },
  'Alert (CloseButton)': { C: AlertCloseButton as unknown as AnyComponent, props: { label: 'Dismiss' } },
  Kbd: { C: Kbd as unknown as AnyComponent, props: {} },
  Link: { C: Link as unknown as AnyComponent, props: { href: '/x', external: true } },
  // Tag is a compound: one row per part.
  'Tag (Root)': { C: TagRoot as unknown as AnyComponent, props: {} },
  // Table is a compound: one row per part.
  'Table (Root)': { C: TableRoot as unknown as AnyComponent, props: {} },
  'Table (Caption)': { C: TableCaption as unknown as AnyComponent, props: {} },
  'Table (Header)': { C: TableHeader as unknown as AnyComponent, props: {} },
  'Table (Body)': { C: TableBody as unknown as AnyComponent, props: {} },
  'Table (Footer)': { C: TableFooter as unknown as AnyComponent, props: {} },
  'Table (Row)': { C: TableRow as unknown as AnyComponent, props: {} },
  'Table (HeaderCell)': { C: TableHeaderCell as unknown as AnyComponent, props: {} },
  'Table (Cell)': { C: TableCell as unknown as AnyComponent, props: {} },
  'Table (ScrollArea)': { C: TableScrollArea as unknown as AnyComponent, props: {} },
  'Table (SortButton)': { C: TableSortButton as unknown as AnyComponent, props: {} },
  'Table (Loading)': { C: TableLoading as unknown as AnyComponent, props: {} },
  'Table (Empty)': { C: TableEmpty as unknown as AnyComponent, props: {} },
  'Table (Error)': { C: TableError as unknown as AnyComponent, props: {} },
  'Tag (Label)': { C: TagLabel as unknown as AnyComponent, props: {} },
  'Tag (RemoveButton)': { C: TagRemoveButton as unknown as AnyComponent, props: { label: 'Remove' } },
  'Tag (Group)': { C: TagGroup as unknown as AnyComponent, props: {} },
  // List is a compound: one row per part, each with its own `asChild ? Slot` occurrence.
  'List (Root)': { C: ListRoot as unknown as AnyComponent, props: {} },
  'List (Item)': { C: ListItem as unknown as AnyComponent, props: {} },
  'List (Indicator)': { C: ListIndicator as unknown as AnyComponent, props: {} },
  // Card is a compound: one row per part.
  'Card (Root)': { C: CardRoot as unknown as AnyComponent, props: {} },
  'Card (Header)': { C: CardHeader as unknown as AnyComponent, props: {} },
  'Card (Title)': { C: CardTitle as unknown as AnyComponent, props: {} },
  'Card (Description)': { C: CardDescription as unknown as AnyComponent, props: {} },
  'Card (Body)': { C: CardBody as unknown as AnyComponent, props: {} },
  'Card (Footer)': { C: CardFooter as unknown as AnyComponent, props: {} },
  // DataList is a compound: one row per part.
  'DataList (Root)': { C: DataListRoot as unknown as AnyComponent, props: {} },
  'DataList (Item)': { C: DataListItem as unknown as AnyComponent, props: {} },
  'DataList (Label)': { C: DataListLabel as unknown as AnyComponent, props: {} },
  'DataList (Value)': { C: DataListValue as unknown as AnyComponent, props: {} },
  // Button renders its own Slot on the plain path; with `onAction` it renders ActionButton
  // (core), which has its own asChild tests, so the lifecycle path gets a row too.
  Button: { C: Button as unknown as AnyComponent, props: {} },
  'Button (lifecycle)': {
    C: Button as unknown as AnyComponent,
    props: { onAction: () => {} },
  },
  // IconButton and CloseButton compose Button and own aria-label (it is their
  // required `label`), so their row expects the label, not the probe. A child's
  // `aria-label={undefined}` must still not erase it.
  IconButton: {
    C: IconButton as unknown as AnyComponent,
    props: { label: 'x' },
    ariaLabel: 'x',
  },
  CloseButton: {
    C: CloseButton as unknown as AnyComponent,
    props: { label: 'x' },
    ariaLabel: 'x',
  },
  // Blockquote is a compound: one row per part, since each part has its own
  // `asChild ? Slot` occurrence (the completeness guard below counts them).
  'Blockquote (Root)': { C: BlockquoteRoot as unknown as AnyComponent, props: {} },
  'Blockquote (Content)': {
    C: BlockquoteContent as unknown as AnyComponent,
    props: { cite: 'https://example.com/source' },
  },
  'Blockquote (Caption)': { C: BlockquoteCaption as unknown as AnyComponent, props: {} },
  Prose: { C: Prose as unknown as AnyComponent, props: { size: 'lg', measure: 'narrow' } },
  // Checkbox is a compound over the core checkbox parts, one row per part (F2-4). Every part but the Root
  // and the Group only works inside the Root, and a Root without its native Input throws in development,
  // so `wrap` supplies the Root with the Input (the Root and Item rows add the Input themselves).
  'Checkbox (Root)': {
    C: rootWithInput(
      CheckboxRoot as unknown as AnyComponent,
      CheckboxInput as unknown as AnyComponent,
    ),
    props: {},
  },
  'Checkbox (Input)': {
    C: CheckboxInput as unknown as AnyComponent,
    props: {},
    childless: true,
    wrap: (node) => <CheckboxRoot>{node}</CheckboxRoot>,
  },
  'Checkbox (Control)': {
    C: CheckboxControl as unknown as AnyComponent,
    props: {},
    wrap: (node) => (
      <CheckboxRoot>
        <CheckboxInput />
        {node}
      </CheckboxRoot>
    ),
  },
  'Checkbox (Indicator)': {
    C: CheckboxIndicator as unknown as AnyComponent,
    props: {},
    wrap: (node) => (
      <CheckboxRoot>
        <CheckboxInput />
        {node}
      </CheckboxRoot>
    ),
  },
  'Checkbox (Label)': {
    C: CheckboxLabel as unknown as AnyComponent,
    props: {},
    wrap: (node) => (
      <CheckboxRoot>
        <CheckboxInput />
        {node}
      </CheckboxRoot>
    ),
  },
  'Checkbox (Group)': { C: CheckboxGroup as unknown as AnyComponent, props: {} },
  // Radio is a compound over the core radio-group parts (F2-5): the Item is the Root of one radio and
  // lives inside a Radio.Group; every part below the Item needs an Item with its native Input.
  'Radio (Group)': { C: RadioGroup as unknown as AnyComponent, props: {} },
  'Radio (Item)': {
    C: rootWithInput(RadioItem as unknown as AnyComponent, RadioInput as unknown as AnyComponent),
    props: { value: 'a' },
    wrap: (node) => <RadioGroup name="g">{node}</RadioGroup>,
  },
  'Radio (Input)': {
    C: RadioInput as unknown as AnyComponent,
    props: {},
    childless: true,
    wrap: (node) => (
      <RadioGroup name="g">
        <RadioItem value="a">{node}</RadioItem>
      </RadioGroup>
    ),
  },
  'Radio (Control)': {
    C: RadioControl as unknown as AnyComponent,
    props: {},
    wrap: (node) => reactRadioShell(node),
  },
  'Radio (Indicator)': {
    C: RadioIndicator as unknown as AnyComponent,
    props: {},
    wrap: (node) => reactRadioShell(node),
  },
  'Radio (Label)': {
    C: RadioLabel as unknown as AnyComponent,
    props: {},
    wrap: (node) => reactRadioShell(node),
  },
  // Switch is a compound over the core switch parts (F2-6): every part but the Root needs a Root with its native Input.
  'Switch (Root)': {
    C: rootWithInput(SwitchRoot as unknown as AnyComponent, SwitchInput as unknown as AnyComponent),
    props: {},
  },
  'Switch (Input)': {
    C: SwitchInput as unknown as AnyComponent,
    props: {},
    childless: true,
    wrap: (node) => <SwitchRoot>{node}</SwitchRoot>,
  },
  'Switch (Control)': {
    C: SwitchControl as unknown as AnyComponent,
    props: {},
    wrap: (node) => reactSwitchShell(node),
  },
  'Switch (Thumb)': {
    C: SwitchThumb as unknown as AnyComponent,
    props: {},
    wrap: (node) => reactSwitchShell(node),
  },
  'Switch (Label)': {
    C: SwitchLabel as unknown as AnyComponent,
    props: {},
    wrap: (node) => reactSwitchShell(node),
  },

  // Field is a compound over the core field parts, each with its own asChild delegation, so one
  // row per part. A part only works inside its Root (Label, Description) or while the Field is
  // invalid (Error), so `wrap` supplies the Root and, for the Error, the invalid state.
  'Field (Root)': { C: FieldRoot as unknown as AnyComponent, props: {} },
  'Field (Label)': {
    C: FieldLabel as unknown as AnyComponent,
    props: {},
    wrap: (node) => <FieldRoot>{node}</FieldRoot>,
  },
  'Field (Description)': {
    C: FieldDescription as unknown as AnyComponent,
    props: {},
    wrap: (node) => <FieldRoot>{node}</FieldRoot>,
  },
  'Field (Error)': {
    C: FieldError as unknown as AnyComponent,
    props: {},
    wrap: (node) => <FieldRoot invalid>{node}</FieldRoot>,
  },
  // Fieldset is a compound over the core fieldset parts, one row per part. The Legend, Description and
  // Error only work inside the Root, and the Error only renders while the group is invalid, so `wrap`
  // supplies the Root (invalid for the Error).
  'Fieldset (Root)': { C: FieldsetRoot as unknown as AnyComponent, props: {} },
  'Fieldset (Legend)': {
    C: FieldsetLegend as unknown as AnyComponent,
    props: {},
    wrap: (node) => <FieldsetRoot>{node}</FieldsetRoot>,
  },
  'Fieldset (Description)': {
    C: FieldsetDescription as unknown as AnyComponent,
    props: {},
    wrap: (node) => <FieldsetRoot>{node}</FieldsetRoot>,
  },
  'Fieldset (Error)': {
    C: FieldsetError as unknown as AnyComponent,
    props: {},
    wrap: (node) => <FieldsetRoot invalid>{node}</FieldsetRoot>,
  },
  // Form is a compound over the core form root, one row per part. The Root is probed with a `span`
  // child like every other row (the development warning that a Form child should render a `<form>`
  // is only a warning), and carries no recipe class (Form has no recipe); Form.Submit only works inside
  // the Root, so `wrap` supplies it. The completeness guard asks for the Submit row (its `<Button>` is
  // the asChild Slot it renders); the Root row is an extra.
  'Form (Root)': { C: FormRoot as unknown as AnyComponent, props: { onAction: () => {} } },
  'Form (Submit)': {
    C: FormSubmit as unknown as AnyComponent,
    props: {},
    wrap: (node) => <FormRoot onAction={() => {}}>{node}</FormRoot>,
  },
  // Input renders the core FieldControl (an input, so a void element): its plain render has no children.
  Input: { C: Input as unknown as AnyComponent, props: {}, childless: true },
  // Textarea renders the core FieldControl as a textarea: the plain render has no children (a controlled
  // textarea cannot take them), and the asChild renders still pass the child element.
  Textarea: { C: Textarea as unknown as AnyComponent, props: {}, childless: true },
  // NativeSelect renders the core FieldControl as a select, and its asChild child must be a select (any
  // other element logs `NativeSelect:asChild-not-select`). The matrix probes asChild with a span, so the
  // row turns that child into a select carrying the span's props (and its ref); the plain render has no children.
  NativeSelect: { C: nativeSelectRow(), props: {}, childless: true },
  // NumberInput is a compound over the core number input parts, one row per part (F3-7). The Input and the
  // two steppers only work inside the Root, so `wrap` supplies it; the Root row adds the visible Input itself
  // (a Root without one warns in development). The Input renders a void input, so its plain render has no children.
  'NumberInput (Root)': {
    C: rootWithInput(
      NumberInputRoot as unknown as AnyComponent,
      NumberInputInput as unknown as AnyComponent,
    ),
    props: {},
  },
  'NumberInput (Input)': {
    C: NumberInputInput as unknown as AnyComponent,
    props: {},
    childless: true,
    wrap: (node) => <NumberInputRoot>{node}</NumberInputRoot>,
  },
  'NumberInput (Increment)': {
    C: NumberInputIncrement as unknown as AnyComponent,
    props: {},
    wrap: (node) => (
      <NumberInputRoot>
        <NumberInputInput aria-label="Quantity" />
        {node}
      </NumberInputRoot>
    ),
  },
  'NumberInput (Decrement)': {
    C: NumberInputDecrement as unknown as AnyComponent,
    props: {},
    wrap: (node) => (
      <NumberInputRoot>
        <NumberInputInput aria-label="Quantity" />
        {node}
      </NumberInputRoot>
    ),
  },
  // Slider is a compound over the core slider parts, one row per part (F3-8). The Track, Range and Thumb only work
  // inside the Root, so `wrap` supplies it (a Thumb needs a Track beside it only for the pointer, not to render).
  // The Thumb carries its aria-label on the hidden input inside it, not on the element, so the label probe is
  // not expected on the element (`ariaLabel: null`).
  'Slider (Root)': { C: SliderRoot as unknown as AnyComponent, props: {} },
  'Slider (Track)': {
    C: SliderTrack as unknown as AnyComponent,
    props: {},
    wrap: (node) => <SliderRoot>{node}</SliderRoot>,
  },
  'Slider (Range)': {
    C: SliderRange as unknown as AnyComponent,
    props: {},
    wrap: (node) => (
      <SliderRoot>
        <SliderTrack>{node}</SliderTrack>
      </SliderRoot>
    ),
  },
  'Slider (Thumb)': {
    C: SliderThumb as unknown as AnyComponent,
    props: {},
    ariaLabel: null,
    wrap: (node) => (
      <SliderRoot>
        <SliderTrack />
        {node}
      </SliderRoot>
    ),
  },
  // SegmentedControl is a compound over the core segmented-control parts (F4-5). The Root is the radiogroup and renders
  // the internal indicator itself; the Item lives inside a Root and carries its aria-label on the native radio inside
  // it, not on the element (`ariaLabel: null`). The indicator is internal and not a part.
  'SegmentedControl (Root)': { C: SegmentedControlRoot as unknown as AnyComponent, props: {} },
  'SegmentedControl (Item)': {
    C: SegmentedControlItem as unknown as AnyComponent,
    props: { value: 'a' },
    ariaLabel: null,
    wrap: (node) => <SegmentedControlRoot name="g">{node}</SegmentedControlRoot>,
  },
  // Select is a compound over the core select parts, one row per part (F4-6). `Select.Root` renders no element, so it has no
  // asChild and no row: the F4 completeness guard names the eleven parts below and treats a `Select (Root)` row as stale by
  // construction (see `f4RowProblems`). Every part but the Root only works inside it, so `wrap` supplies it; the Trigger's
  // asChild child must be a button (any other element logs `Select:trigger-asChild-not-button`), so its row turns the matrix's
  // span child into a button that carries the span's props and ref. The Content is portaled and always mounted (hidden while
  // closed), which `getByTestId` finds on the body. The ItemIndicator renders only inside a selected Item, so its wrap selects it.
  'Select (Trigger)': { C: selectTriggerRow(), props: {}, wrap: (node) => <SelectRoot>{node}</SelectRoot> },
  'Select (Value)': { C: SelectValue as unknown as AnyComponent, props: {}, wrap: (node) => <SelectRoot>{node}</SelectRoot> },
  'Select (Icon)': { C: SelectIcon as unknown as AnyComponent, props: {}, wrap: (node) => <SelectRoot>{node}</SelectRoot> },
  'Select (Content)': { C: SelectContent as unknown as AnyComponent, props: {}, wrap: (node) => <SelectRoot>{node}</SelectRoot> },
  'Select (Viewport)': {
    C: SelectViewport as unknown as AnyComponent,
    props: {},
    wrap: (node) => <SelectRoot>{node}</SelectRoot>,
  },
  'Select (Item)': {
    C: SelectItem as unknown as AnyComponent,
    props: { value: 'a' },
    wrap: (node) => <SelectRoot>{node}</SelectRoot>,
  },
  'Select (ItemText)': {
    C: SelectItemText as unknown as AnyComponent,
    props: {},
    wrap: (node) => (
      <SelectRoot>
        <SelectItem value="a">{node}</SelectItem>
      </SelectRoot>
    ),
  },
  'Select (ItemIndicator)': {
    C: SelectItemIndicator as unknown as AnyComponent,
    props: {},
    wrap: (node) => (
      <SelectRoot defaultValue="a">
        <SelectItem value="a">
          <SelectItemText>A</SelectItemText>
          {node}
        </SelectItem>
      </SelectRoot>
    ),
  },
  'Select (Group)': { C: SelectGroup as unknown as AnyComponent, props: {}, wrap: (node) => <SelectRoot>{node}</SelectRoot> },
  'Select (Label)': {
    C: SelectLabel as unknown as AnyComponent,
    props: {},
    wrap: (node) => (
      <SelectRoot>
        <SelectGroup>{node}</SelectGroup>
      </SelectRoot>
    ),
  },
  'Select (Separator)': {
    C: SelectSeparator as unknown as AnyComponent,
    props: {},
    wrap: (node) => <SelectRoot>{node}</SelectRoot>,
  },
};

/**
 * The toggle parts of core, run through the same matrix today (F2-3): the react Checkbox, Radio and Switch
 * parts do not exist yet, so the rows are named `core ...` and live outside `table`, like `fixtureTable`.
 * They prove the parts the react layer will render honour the contract, and F2-4..6 add the real rows to
 * `table` (named `Checkbox (Root)`, ...), which `toggleRowProblems` and the completeness guard below demand.
 * A part that only works inside its Root gets a `wrap` that supplies the Root and the native Input (a Root
 * without an Input throws in development). The Root rows add the Input themselves: under `asChild` the child
 * element is the Root, so the Input is appended inside it.
 */
function rootWithInput(Root: AnyComponent, Input: AnyComponent): AnyComponent {
  const Row = forwardRef<HTMLElement, { asChild?: boolean; children?: ReactElement | string }>(
    function RootRow({ asChild, children, ...rest }, ref) {
      if (asChild && isValidElement(children)) {
        return (
          <Root asChild ref={ref} {...rest}>
            {cloneElement(children as ReactElement<Record<string, unknown>>, undefined, <Input />)}
          </Root>
        );
      }
      return (
        <Root ref={ref} {...rest}>
          {children}
          <Input />
        </Root>
      );
    },
  );
  return Row as unknown as AnyComponent;
}

/** `NativeSelect` with the matrix's span child swapped for a select that carries the span's props, ref included. */
function nativeSelectRow(): AnyComponent {
  const Row = forwardRef<HTMLSelectElement, { asChild?: boolean; children?: ReactElement | string }>(
    function NativeSelectRow({ asChild, children, ...rest }, ref) {
      if (asChild && isValidElement(children)) {
        const { children: _text, ...childProps } = children.props as Record<string, unknown>;
        return (
          <NativeSelect asChild ref={ref} {...rest}>
            <select {...childProps} />
          </NativeSelect>
        );
      }
      return <NativeSelect ref={ref} {...rest} />;
    },
  );
  return Row as unknown as AnyComponent;
}

/** `Select.Trigger` with the matrix's span child swapped for a button that carries the span's props, ref included. */
function selectTriggerRow(): AnyComponent {
  const Row = forwardRef<HTMLButtonElement, { asChild?: boolean; children?: ReactElement | string }>(
    function SelectTriggerRow({ asChild, children, ...rest }, ref) {
      if (asChild && isValidElement(children)) {
        const { children: text, ...childProps } = children.props as Record<string, unknown>;
        return (
          <SelectTrigger asChild ref={ref} {...rest}>
            <button {...childProps}>{text as string}</button>
          </SelectTrigger>
        );
      }
      return <SelectTrigger ref={ref} {...rest}>{children}</SelectTrigger>;
    },
  );
  return Row as unknown as AnyComponent;
}

const asAny = (component: unknown): AnyComponent => component as AnyComponent;
const checkboxShell = (node: ReactElement, input = true) => (
  <CoreCheckboxRoot>
    {input ? <CoreCheckboxInput /> : null}
    {node}
  </CoreCheckboxRoot>
);
const radioShell = (node: ReactElement, input = true) => (
  <CoreRadioGroup name="g">
    <CoreRadioItem value="a">
      {input ? <CoreRadioInput /> : null}
      {node}
    </CoreRadioItem>
  </CoreRadioGroup>
);
const switchShell = (node: ReactElement) => (
  <CoreSwitchRoot>
    <CoreSwitchInput />
    {node}
  </CoreSwitchRoot>
);

const coreToggleTable: Record<string, Row> = {
  'core Checkbox (Root)': {
    C: rootWithInput(asAny(CoreCheckboxRoot), asAny(CoreCheckboxInput)),
    props: {},
  },
  'core Checkbox (Input)': {
    C: asAny(CoreCheckboxInput),
    props: {},
    childless: true,
    wrap: (node) => <CoreCheckboxRoot>{node}</CoreCheckboxRoot>,
  },
  'core Checkbox (Control)': {
    C: asAny(CoreCheckboxControl),
    props: {},
    wrap: (node) => checkboxShell(node),
  },
  'core Checkbox (Indicator)': {
    C: asAny(CoreCheckboxIndicator),
    props: {},
    wrap: (node) => checkboxShell(node),
  },
  'core Checkbox (Label)': {
    C: asAny(CoreCheckboxLabel),
    props: {},
    wrap: (node) => checkboxShell(node),
  },
  'core Checkbox (Group)': { C: asAny(CoreCheckboxGroup), props: {} },
  'core Radio (Group)': { C: asAny(CoreRadioGroup), props: {} },
  'core Radio (Item)': {
    C: rootWithInput(asAny(CoreRadioItem), asAny(CoreRadioInput)),
    props: { value: 'a' },
    wrap: (node) => <CoreRadioGroup name="g">{node}</CoreRadioGroup>,
  },
  'core Radio (Input)': {
    C: asAny(CoreRadioInput),
    props: {},
    childless: true,
    wrap: (node) => (
      <CoreRadioGroup name="g">
        <CoreRadioItem value="a">{node}</CoreRadioItem>
      </CoreRadioGroup>
    ),
  },
  'core Radio (Control)': {
    C: asAny(CoreRadioControl),
    props: {},
    wrap: (node) => radioShell(node),
  },
  'core Radio (Indicator)': {
    C: asAny(CoreRadioIndicator),
    props: {},
    wrap: (node) => radioShell(node),
  },
  'core Radio (Label)': { C: asAny(CoreRadioLabel), props: {}, wrap: (node) => radioShell(node) },
  'core Switch (Root)': {
    C: rootWithInput(asAny(CoreSwitchRoot), asAny(CoreSwitchInput)),
    props: {},
  },
  'core Switch (Input)': {
    C: asAny(CoreSwitchInput),
    props: {},
    childless: true,
    wrap: (node) => <CoreSwitchRoot>{node}</CoreSwitchRoot>,
  },
  'core Switch (Control)': {
    C: asAny(CoreSwitchControl),
    props: {},
    wrap: (node) => switchShell(node),
  },
  'core Switch (Thumb)': {
    C: asAny(CoreSwitchThumb),
    props: {},
    wrap: (node) => switchShell(node),
  },
  'core Switch (Label)': {
    C: asAny(CoreSwitchLabel),
    props: {},
    wrap: (node) => switchShell(node),
  },
};

/**
 * The parts each toggle component must have an asChild row for, by directory (D12 and the F2 plan): a react
 * directory that exists owes every one of these rows in `table`, named `<Dir> (<Part>)`. Radio's Root is its
 * `Group` and its repeated part is `Item`.
 */
const TOGGLE_PARTS: Record<string, string[]> = {
  Checkbox: ['Root', 'Input', 'Control', 'Indicator', 'Label', 'Group'],
  Radio: ['Group', 'Item', 'Input', 'Control', 'Indicator', 'Label'],
  Switch: ['Root', 'Input', 'Control', 'Thumb', 'Label'],
};

/**
 * What is wrong between the toggle directories that exist and the row keys: every expected part of an
 * existing directory needs its `<Dir> (<Part>)` row, and the rows of a directory that is gone are stale.
 * Until F2-4..6 land no such directory exists, so the check is silent; it turns on the moment one does.
 */
function toggleRowProblems(existingDirs: string[], rowKeys: string[]): string[] {
  const problems: string[] = [];
  for (const [dir, parts] of Object.entries(TOGGLE_PARTS)) {
    const exists = existingDirs.includes(dir);
    for (const part of parts) {
      const has = rowKeys.includes(`${dir} (${part})`);
      if (exists && !has) problems.push(`${dir} exists but has no asChild row for "${part}"`);
      if (!exists && has) problems.push(`${dir} (${part}) has a row but src/${dir} does not exist`);
    }
  }
  return problems;
}
/**
 * The F3 components (Native Select, Number Input, Slider; F3-5 completeness guard, built F3-6..8). The
 * react parts do not exist yet, so no row imports them; the moment a directory exists it owes one row
 * per entry here, in `table`, keyed `<Dir> (<Part>)` (NativeSelect is one component and is keyed by its
 * directory name). PENDING until then: `f3RowProblems` is silent for a directory that does not exist, and
 * red for a stale row. The scan above (`rowProblems`) already demands rows from the `asChild ? Slot` and
 * core-delegation counts; this list names the parts so a missing one is reported by name. A placement or
 * placeholder row is not added here: placement-invariance rows are added with the components.
 */
const F3_PARTS: Record<string, string[]> = {
  NativeSelect: [],
  NumberInput: ['Root', 'Input', 'Increment', 'Decrement'],
  Slider: ['Root', 'Track', 'Range', 'Thumb'],
};

/** The row keys one F3 directory owes: `Dir` for a single component, `Dir (Part)` per part otherwise. */
const f3RowKeys = (dir: string, parts: string[]): string[] =>
  parts.length === 0 ? [dir] : parts.map((part) => `${dir} (${part})`);

/** What is wrong between the F3 directories that exist and the row keys; silent while no F3 directory exists. */
function f3RowProblems(existingDirs: string[], rowKeys: string[]): string[] {
  const problems: string[] = [];
  for (const [dir, parts] of Object.entries(F3_PARTS)) {
    const exists = existingDirs.includes(dir);
    for (const key of f3RowKeys(dir, parts)) {
      const has = rowKeys.includes(key);
      if (exists && !has) problems.push(`${dir} exists but has no asChild row "${key}"`);
      if (!exists && has) problems.push(`${key} has a row but src/${dir} does not exist`);
    }
  }
  return problems;
}
/**
 * The F4 components (Segmented Control, Select; F4-4 completeness guard, built F4-5 and F4-6). Same
 * mechanism as F3: the react parts do not exist yet, so no row imports them; the moment a directory exists
 * it owes one row per entry here, in `table`, keyed `<Dir> (<Part>)`. `Select.Root` renders no element (the
 * documented exception, OQ-F4-15), so it has no asChild and no row: it is absent from the list on purpose,
 * and a row named for it is stale by construction. The Segmented indicator is internal and not a part.
 */
const F4_PARTS: Record<string, string[]> = {
  SegmentedControl: ['Root', 'Item'],
  Select: [
    'Trigger',
    'Value',
    'Icon',
    'Content',
    'Viewport',
    'Item',
    'ItemText',
    'ItemIndicator',
    'Group',
    'Label',
    'Separator',
  ],
};

/** What is wrong between the F4 directories that exist and the row keys; silent while no F4 directory exists. */
function f4RowProblems(existingDirs: string[], rowKeys: string[]): string[] {
  const problems: string[] = [];
  for (const [dir, parts] of Object.entries(F4_PARTS)) {
    const exists = existingDirs.includes(dir);
    for (const key of f3RowKeys(dir, parts)) {
      const has = rowKeys.includes(key);
      if (exists && !has) problems.push(`${dir} exists but has no asChild row "${key}"`);
      if (!exists && has) problems.push(`${key} has a row but src/${dir} does not exist`);
    }
    // Select.Root has no element, so a row for it can never be valid.
    if (dir === 'Select' && rowKeys.includes('Select (Root)'))
      problems.push('Select (Root) has a row but Select.Root renders no element (it has no asChild)');
  }
  return problems;
}
/**
 * The D1 components (Kbd, List, Data List, Card; D1-0c completeness guard, built D1-1..D1-4). Same mechanism as
 * F3 and F4: the react parts do not exist yet, so no row imports them; the moment a directory exists it owes one
 * row per entry here, in `table`, keyed `<Dir> (<Part>)` (Kbd is one element and is keyed by its directory name).
 * Every D1 part is a presentational element with `asChild` through the shared `Slot`. PENDING until then:
 * `d1RowProblems` is silent for a directory that does not exist and red for a stale row.
 */
const D1_PARTS: Record<string, string[]> = {
  Kbd: [],
  List: ['Root', 'Item', 'Indicator'],
  DataList: ['Root', 'Item', 'Label', 'Value'],
  Card: ['Root', 'Header', 'Title', 'Description', 'Body', 'Footer'],
};

/** What is wrong between the D1 directories that exist and the row keys; silent while no D1 directory exists. */
function d1RowProblems(existingDirs: string[], rowKeys: string[]): string[] {
  const problems: string[] = [];
  for (const [dir, parts] of Object.entries(D1_PARTS)) {
    const exists = existingDirs.includes(dir);
    for (const key of f3RowKeys(dir, parts)) {
      const has = rowKeys.includes(key);
      if (exists && !has) problems.push(`${dir} exists but has no asChild row "${key}"`);
      if (!exists && has) problems.push(`${key} has a row but src/${dir} does not exist`);
    }
  }
  return problems;
}
/**
 * The D2 components (Icon, Tag; D2-0 completeness guard, built D2-1 and D2-2). Same mechanism as D1: no row
 * imports the components yet; the moment `src/Icon` or `src/Tag` exists it owes one row per entry here, in
 * `table`, keyed `<Dir> (<Part>)` (Icon is one element and is keyed by its directory name). PENDING until then.
 */
const D2_PARTS: Record<string, string[]> = {
  Icon: [],
  Tag: ['Root', 'Label', 'RemoveButton', 'Group'],
};

/** What is wrong between the D2 directories that exist and the row keys; silent while no D2 directory exists. */
function d2RowProblems(existingDirs: string[], rowKeys: string[]): string[] {
  const problems: string[] = [];
  for (const [dir, parts] of Object.entries(D2_PARTS)) {
    const exists = existingDirs.includes(dir);
    for (const key of f3RowKeys(dir, parts)) {
      const has = rowKeys.includes(key);
      if (exists && !has) problems.push(`${dir} exists but has no asChild row "${key}"`);
      if (!exists && has) problems.push(`${key} has a row but src/${dir} does not exist`);
    }
  }
  return problems;
}

/**
 * The D3 component (Table; D3-0 completeness guard, built D3-1). Same mechanism as D1 and D2: the moment
 * `src/Table` exists it owes one row per part here, in `table`, keyed `Table (<Part>)`. PENDING until then.
 */
const D3_PARTS: Record<string, string[]> = {
  Table: [
    'Root',
    'Caption',
    'Header',
    'Body',
    'Footer',
    'Row',
    'HeaderCell',
    'Cell',
    'ScrollArea',
    'SortButton',
    'Loading',
    'Empty',
    'Error',
  ],
};

/** What is wrong between the D3 directories that exist and the row keys; silent while no D3 directory exists. */
function d3RowProblems(existingDirs: string[], rowKeys: string[]): string[] {
  const problems: string[] = [];
  for (const [dir, parts] of Object.entries(D3_PARTS)) {
    const exists = existingDirs.includes(dir);
    for (const key of f3RowKeys(dir, parts)) {
      const has = rowKeys.includes(key);
      if (exists && !has) problems.push(`${dir} exists but has no asChild row "${key}"`);
      if (!exists && has) problems.push(`${key} has a row but src/${dir} does not exist`);
    }
  }
  return problems;
}
/**
 * The FB1 components (Feedback: Spinner, Skeleton, Progress, Alert; FB-0 completeness guard, built FB1-1..FB1-4).
 * Same mechanism as D1 to D3: the moment `src/<Dir>` exists it owes one row per part here, in `table`, keyed
 * `<Dir> (<Part>)` (a single-element component, an empty list, one row keyed `<Dir>`). PENDING until then.
 */
const FB1_PARTS: Record<string, string[]> = {
  Spinner: [],
  Skeleton: [],
  Progress: ['Root', 'Track', 'Indicator', 'Label', 'ValueText'],
  Alert: ['Root', 'Icon', 'Title', 'Description', 'CloseButton'],
};

/** What is wrong between the FB1 directories that exist and the row keys; silent while no FB1 directory exists. */
function fb1RowProblems(existingDirs: string[], rowKeys: string[]): string[] {
  const problems: string[] = [];
  for (const [dir, parts] of Object.entries(FB1_PARTS)) {
    const exists = existingDirs.includes(dir);
    for (const key of f3RowKeys(dir, parts)) {
      const has = rowKeys.includes(key);
      if (exists && !has) problems.push(`${dir} exists but has no asChild row "${key}"`);
      if (!exists && has) problems.push(`${key} has a row but src/${dir} does not exist`);
    }
  }
  return problems;
}

const probeStyle = { '--probe': '1' } as CSSProperties;

function dataAttributes(el: Element): Record<string, string> {
  const out: Record<string, string> = {};
  for (const attr of Array.from(el.attributes)) {
    if (attr.name.startsWith('data-')) out[attr.name] = attr.value;
  }
  return out;
}

describe.each([
  ['undefined', undefined],
  ['null', null],
])('asChild contract matrix: child props set to %s', (_label, unset) => {
  describe.each(Object.entries({ ...table, ...fixtureTable, ...coreToggleTable }))(
    '%s',
    (_name, { C, props, ariaLabel = 'probe', wrap, childless }) => {
      const childUnset = {
        className: unset,
        style: unset,
        'data-probe': unset,
        'aria-label': unset,
        onClick: unset,
      } as Record<string, unknown>;

      it('keeps className, style, aria-label, and every data-* attribute of the non-asChild render', () => {
        const plain = render(
          place(
            wrap,
            <C
              {...props}
              className="probe"
              data-probe="1"
              aria-label="probe"
              style={probeStyle}
              onClick={() => {}}
              data-testid="host"
            >
              {childless ? undefined : 'x'}
            </C>,
          ),
        );
        const plainEl = plain.getByTestId('host');
        const plainClass = plainEl.getAttribute('class');
        const plainStyle = plainEl.getAttribute('style');
        const plainData = dataAttributes(plainEl);
        plain.unmount();

        const slotted = render(
          place(
            wrap,
            <C
              {...props}
              asChild
              className="probe"
              data-probe="1"
              aria-label="probe"
              style={probeStyle}
              onClick={() => {}}
              data-testid="host"
            >
              <span {...childUnset}>x</span>
            </C>,
          ),
        );
        const el = slotted.getByTestId('host');
        expect(el.getAttribute('aria-label')).toBe(ariaLabel);
        expect(el.getAttribute('class')).toBe(plainClass);
        expect(el.getAttribute('style')).toBe(plainStyle);
        expect(dataAttributes(el)).toEqual(plainData);
        expect(plainClass).toContain('probe');
        expect(plainData['data-probe']).toBe('1');
        expect(plainEl.getAttribute('aria-label')).toBe(ariaLabel);
      });

      it('fires the component onClick exactly once', async () => {
        const spy = vi.fn();
        const user = userEvent.setup();
        const { getByTestId } = render(
          place(
            wrap,
            <C {...props} asChild onClick={spy} data-testid="host">
              <span {...childUnset}>x</span>
            </C>,
          ),
        );
        await user.click(getByTestId('host'));
        expect(spy).toHaveBeenCalledTimes(1);
      });

      it('points the forwarded ref and the child ref at the same node', () => {
        const ref = createRef<HTMLElement>();
        const childRef = createRef<HTMLElement>();
        const { getByTestId } = render(
          place(
            wrap,
            <C {...props} asChild ref={ref} data-testid="host">
              <span {...childUnset} ref={childRef}>
                x
              </span>
            </C>,
          ),
        );
        const el = getByTestId('host');
        expect(ref.current).toBe(el);
        expect(childRef.current).toBe(el);
      });
    },
  );
});

describe('asChild contract matrix: composed asChild chains', () => {
  it('keeps both recipe classes for <Text asChild><Link asChild href><a className={undefined}/></Link></Text>', () => {
    const bare = render(
      <>
        <Text data-testid="text">t</Text>
        <Link href="/x" data-testid="link">
          l
        </Link>
      </>,
    );
    const textClasses = Array.from(bare.getByTestId('text').classList);
    const linkClasses = Array.from(bare.getByTestId('link').classList);
    bare.unmount();

    const chain = render(
      <Text asChild>
        <Link asChild href="/x">
          <a className={undefined} data-testid="chain">
            x
          </a>
        </Link>
      </Text>,
    );
    const el = chain.getByTestId('chain');
    expect(textClasses.length).toBeGreaterThan(0);
    expect(linkClasses.length).toBeGreaterThan(0);
    for (const cls of [...textClasses, ...linkClasses]) {
      expect(el.classList.contains(cls)).toBe(true);
    }
  });

  it('keeps the Link recipe, the Text recipe, and data-truncate for the documented truncation pattern', () => {
    const bare = render(
      <>
        <Text truncate data-testid="text">
          t
        </Text>
        <Link href="/x" data-testid="link">
          l
        </Link>
      </>,
    );
    const textClasses = Array.from(bare.getByTestId('text').classList);
    const linkClasses = Array.from(bare.getByTestId('link').classList);
    bare.unmount();

    const chain = render(
      <Link asChild href="/x">
        <Text truncate as="a" className={undefined} data-testid="chain">
          x
        </Text>
      </Link>,
    );
    const el = chain.getByTestId('chain');
    expect(el.tagName).toBe('A');
    for (const cls of [...textClasses, ...linkClasses]) {
      expect(el.classList.contains(cls)).toBe(true);
    }
    expect(el).toHaveAttribute('data-truncate', '');
  });
});

/**
 * Non-vacuity proof for the rows above: the matrix compares an asChild render
 * with a plain render of the same props, so a row whose props were emptied
 * would still pass. This pins what each row's own props must put on the
 * element, asserted on the asChild render with every child prop unset.
 */
describe('asChild contract matrix: rows carry their own component output', () => {
  const unsetChild = { className: undefined, style: undefined, 'data-probe': undefined } as Record<
    string,
    unknown
  >;
  const rowOutput: Record<string, (el: HTMLElement) => void> = {
    'Text (lineClamp)': (el) => {
      expect(el).toHaveAttribute('data-line-clamp', '2');
      expect(el.style.getPropertyValue('--panux-text-line-clamp')).toBe('2');
    },
    'Text (truncate)': (el) => expect(el).toHaveAttribute('data-truncate', ''),
    'Heading (lineClamp)': (el) => {
      expect(el).toHaveAttribute('data-line-clamp', '2');
      expect(el.style.getPropertyValue('--panux-heading-line-clamp')).toBe('2');
    },
    'Heading (truncate)': (el) => expect(el).toHaveAttribute('data-truncate', ''),
    AspectRatio: (el) => expect(el.style.aspectRatio).toBe('2 / 1'),
    SimpleGrid: (el) => expect(el.style.gridTemplateColumns).toBe('repeat(3, minmax(0, 1fr))'),
    Link: (el) => {
      expect(el).toHaveAttribute('data-external', '');
      expect(el).toHaveAttribute('rel', 'noopener noreferrer');
    },
    // Content's own prop must survive under asChild; Root and Caption carry
    // only a recipe class (the "has a recipe className to lose" test below).
    'Blockquote (Content)': (el) =>
      expect(el).toHaveAttribute('cite', 'https://example.com/source'),
    // Prose emits no data attribute and has no prop of its own to keep: its row
    // output is the two recipe classes its size and measure props select.
    Prose: (el) => {
      expect(el.className).toContain(proseRecipe.classNames.variants.size.lg);
      expect(el.className).toContain(proseRecipe.classNames.variants.measure.narrow);
    },
  };

  it.each(Object.entries(rowOutput))(
    '%s keeps its own data attribute, style, or rel under asChild',
    (name, check) => {
      const { C, props, wrap } = table[name]!;
      const { getByTestId } = render(
        place(
          wrap,
          <C {...props} asChild data-testid="host">
            <span {...unsetChild}>x</span>
          </C>,
        ),
      );
      check(getByTestId('host'));
    },
  );

  it('every row except Box and Form (Root) (bare passthroughs with no recipe) has a recipe className to lose', () => {
    for (const [name, { C, props, wrap }] of Object.entries(table)) {
      if (name === 'Box' || name === 'Form (Root)') continue;
      const { getByTestId, unmount } = render(
        place(
          wrap,
          <C {...props} asChild data-testid="host">
            <span className={undefined}>x</span>
          </C>,
        ),
      );
      expect(getByTestId('host').className, name).not.toBe('');
      unmount();
    }
  });
});

/**
 * The completeness guard, as pure functions over source text so a fixture can
 * drive them. A react directory REQUIRES one row per
 *   (1) `asChild ? Slot` occurrence in its own sources, plus
 *   (2) JSX element that renders a core primitive imported from
 *       `@panux-ui/core/<sub>` whose core declaration contains `asChild ? Slot`
 *       (a Field part that renders `FieldControl`, a Fieldset part that renders
 *       `FieldsetLegend`), counted only when the element can receive asChild: it
 *       carries an `asChild` attribute or a spread attribute (`{...rest}`).
 *       An element with neither (the internal `<VisuallyHidden>` text Mark
 *       renders) exposes no asChild of its own and needs no row,
 *   (3) or, failing both, one row for a component that forwards asChild to a
 *       composed react component (see `forwardersOf`).
 */
const OWN_SLOT = 'asChild ? Slot';
const isTestFile = /\.(test|stories|a11y\.test)\.tsx?$|\.d\.ts$/;

/** Names of core functions and consts whose own declaration text contains `asChild ? Slot`. */
function coreSlotExports(coreFiles: string[]): Set<string> {
  const names = new Set<string>();
  for (const text of coreFiles) {
    if (!text.includes(OWN_SLOT)) continue;
    const sf = ts.createSourceFile(
      'core.tsx',
      text,
      ts.ScriptTarget.ES2022,
      true,
      ts.ScriptKind.TSX,
    );
    for (const statement of sf.statements) {
      if (ts.isFunctionDeclaration(statement) && statement.name) {
        if (statement.getText(sf).includes(OWN_SLOT)) names.add(statement.name.text);
      } else if (ts.isVariableStatement(statement)) {
        for (const declaration of statement.declarationList.declarations) {
          if (ts.isIdentifier(declaration.name) && declaration.getText(sf).includes(OWN_SLOT))
            names.add(declaration.name.text);
        }
      }
    }
  }
  return names;
}

/** How many JSX elements in `text` render a core asChild primitive and can receive asChild. */
function coreDelegations(text: string, slotExports: Set<string>): number {
  return coreElementsRendered(text).filter(
    (element) => slotExports.has(element.name) && element.canReceiveAsChild,
  ).length;
}

/** Rows each react directory needs: `sources` maps a directory name to its non-test source texts. */
function requiredRows(
  sources: Map<string, string[]>,
  slotExports: Set<string>,
): Map<string, number> {
  const required = new Map<string, number>();
  for (const [dir, texts] of sources) {
    let count = 0;
    for (const text of texts) {
      count += text.split(OWN_SLOT).length - 1;
      count += coreDelegations(text, slotExports);
    }
    if (count > 0) required.set(dir, count);
  }
  // A component that renders no Slot of its own but forwards asChild to a composed
  // component needs a row too (IconButton composes Button, CloseButton composes
  // IconButton). Forwarding is either the explicit `asChild={asChild}` or inheriting
  // the composed component's props type (`import { type <X>Props } from '../<X>/<X>'`,
  // so asChild arrives in the rest props). A prose mention of asChild (Highlight,
  // which uses Mark but documents "No asChild") is neither. It runs to a fixed point
  // so a chain of compositions is covered.
  const forwarders = new Set<string>();
  for (let changed = true; changed;) {
    changed = false;
    for (const [name, texts] of sources) {
      if (required.has(name) || forwarders.has(name)) continue;
      const forwards = texts.some((text) => {
        if (text.includes('asChild={asChild}')) return true;
        return Array.from(text.matchAll(/import \{([^}]*)\} from '\.\.\/(\w+)\/\w+'/g)).some(
          (m) =>
            /\btype \w+Props\b/.test(m[1]!) &&
            m[2] !== name &&
            (required.has(m[2]!) || forwarders.has(m[2]!)),
        );
      });
      if (forwards) {
        forwarders.add(name);
        changed = true;
      }
    }
  }
  for (const name of forwarders) required.set(name, 1);
  return required;
}

/** What is wrong between the required counts and the row keys (`Dir` or `Dir (Part)`); empty when complete. */
function rowProblems(required: Map<string, number>, rowKeys: string[]): string[] {
  const rowsByDir = new Map<string, number>();
  for (const key of rowKeys) {
    const dir = key.replace(/ \(.*\)$/, '');
    rowsByDir.set(dir, (rowsByDir.get(dir) ?? 0) + 1);
  }
  const problems: string[] = [];
  for (const dir of rowsByDir.keys()) {
    if (!required.has(dir)) problems.push(`${dir} has a row but renders no asChild Slot`);
  }
  for (const [dir, count] of required) {
    const rows = rowsByDir.get(dir) ?? 0;
    if (rows < count)
      problems.push(`${dir} renders ${count} asChild Slot(s) but has ${rows} row(s)`);
  }
  return problems;
}

function readSources(root: string, recurse: boolean): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const full = resolve(root, entry.name);
    if (entry.isDirectory()) {
      if (recurse) out.push(...readSources(full, recurse));
    } else if (/\.tsx$/.test(entry.name) && !isTestFile.test(entry.name)) {
      out.push(readFileSync(full, 'utf8'));
    }
  }
  return out;
}

function realRequired(): { required: Map<string, number>; slotExports: Set<string> } {
  const srcDir = resolve(__dirname);
  const slotExports = coreSlotExports(
    readSources(resolve(srcDir, '..', '..', 'core', 'src'), true),
  );
  const sources = new Map<string, string[]>();
  for (const dir of readdirSync(srcDir, { withFileTypes: true }).filter((e) => e.isDirectory())) {
    sources.set(dir.name, readSources(resolve(srcDir, dir.name), false));
  }
  const required = requiredRows(sources, slotExports);
  // The core Segmented Control parts delegate asChild to the radio-group parts (a cloneElement path that also adds
  // the indicator or the native radio), so no `asChild ? Slot` text sits in their own declaration and the scan above
  // cannot see them. The react directory still owes one row per part, which this count makes the guard demand.
  if ((sources.get('SegmentedControl') ?? []).length > 0 && !required.has('SegmentedControl'))
    required.set('SegmentedControl', F4_PARTS.SegmentedControl!.length);
  return { required, slotExports };
}

describe('asChild contract matrix: completeness guard', () => {
  it('has at least one row per required asChild slot (own `asChild ? Slot` plus rendered core asChild primitives) in every src/<Component> directory, keyed by directory name, and no row for a directory without one', () => {
    // A compound component renders one Slot per part, so it needs one row per part;
    // a single-element component with two documented modes (Text, Heading) may have
    // more rows than occurrences, never fewer.
    const { required } = realRequired();
    expect(rowProblems(required, Object.keys(table))).toEqual([]);
    expect([...new Set(Object.keys(table).map((k) => k.replace(/ \(.*\)$/, '')))].sort()).toEqual(
      [...required.keys()].sort(),
    );
  });

  it('finds the core asChild primitives in the real core sources', () => {
    const { slotExports } = realRequired();
    for (const name of [
      'FieldRoot',
      'FieldLabel',
      'FieldDescription',
      'FieldError',
      'FieldControl',
      'FieldsetRoot',
      'FieldsetLegend',
      'FieldsetDescription',
      'FieldsetError',
      'VisuallyHidden',
    ]) {
      expect(slotExports.has(name), name).toBe(true);
    }
    // Slot itself and ActionButton render a Slot unconditionally, not `asChild ? Slot`.
    expect(slotExports.has('Slot')).toBe(false);
    expect(slotExports.has('ActionButton')).toBe(false);
  });
});

/**
 * The extension, proven on fixtures (no react Field, Fieldset, Input or Textarea
 * exists yet): synthetic core and react sources drive the same scan the real run
 * uses, including every way it must go red.
 */
describe('asChild contract matrix: the core-primitive scan, on fixtures', () => {
  const CORE = `export const FieldControl = forwardRef(function FieldControl({ asChild, ...rest }, ref) {
  const Comp = asChild ? Slot : 'input';
  return <Comp ref={ref} {...rest} />;
});
export function FieldLabel({ asChild, ...rest }) {
  const Comp = asChild ? Slot : 'label';
  return <Comp {...rest} />;
}
export function notAPrimitive() {
  return <div />;
}
export const Plain = () => <span />;
`;
  const slot = coreSlotExports([CORE]);
  const FIELD = `import { FieldControl, FieldLabel as Label } from '@panux-ui/core/field';
export const FieldInput = (p) => <FieldControl {...p} />;
export const FieldCaption = (p) => <Label asChild={p.asChild} {...p} />;
`;
  const required = (sources: Record<string, string[]>, core = slot) =>
    requiredRows(new Map(Object.entries(sources)), core);

  it('reads the core exports that render `asChild ? Slot` and nothing else', () => {
    expect([...slot].sort()).toEqual(['FieldControl', 'FieldLabel']);
  });

  it('requires one row per rendered core primitive that can receive asChild (spread or asChild attribute), resolving an `as` alias', () => {
    expect(required({ Field: [FIELD] }).get('Field')).toBe(2);
    expect(rowProblems(required({ Field: [FIELD] }), ['Field (Input)', 'Field (Caption)'])).toEqual(
      [],
    );
  });

  it('adds the core elements to the directory own `asChild ? Slot` count', () => {
    const own = `const Comp = asChild ? Slot : 'div';\n`;
    expect(required({ Field: [own, FIELD] }).get('Field')).toBe(3);
  });

  it('goes red when a row is deleted', () => {
    expect(rowProblems(required({ Field: [FIELD] }), ['Field (Input)'])).toEqual([
      'Field renders 2 asChild Slot(s) but has 1 row(s)',
    ]);
  });

  it('goes red when a delegating part is added without a row', () => {
    const more = `${FIELD}export const FieldExtra = (p) => <FieldControl {...p} />;\n`;
    expect(rowProblems(required({ Field: [more] }), ['Field (Input)', 'Field (Caption)'])).toEqual([
      'Field renders 3 asChild Slot(s) but has 2 row(s)',
    ]);
  });

  it('goes red when the core scan is broken (no core asChild primitives found): the rows then have no requirement', () => {
    expect(
      rowProblems(required({ Field: [FIELD] }, new Set()), ['Field (Input)', 'Field (Caption)']),
    ).toEqual(['Field has a row but renders no asChild Slot']);
  });

  it('counts neither an import alone nor an element that cannot receive asChild (the internal <VisuallyHidden> of Mark)', () => {
    const importOnly = `import { FieldControl } from '@panux-ui/core/field';\nexport const X = () => <div />;\n`;
    const noAttributes = `import { FieldControl } from '@panux-ui/core/field';\nexport const X = () => <FieldControl>x</FieldControl>;\n`;
    const local = `import { FieldControl } from './elsewhere';\nexport const X = (p) => <FieldControl {...p} />;\n`;
    expect(required({ A: [importOnly], B: [noAttributes], C: [local] }).size).toBe(0);
  });

  it('a directory that forwards asChild to a delegating directory is a forwarder (fixed point)', () => {
    const forwarder = `import { type FieldProps } from '../Field/Field';\nexport const Wrap = (p: FieldProps) => null;\n`;
    expect(required({ Field: [FIELD], Wrap: [forwarder] }).get('Wrap')).toBe(1);
  });
});

describe('asChild contract matrix: the toggle rows', () => {
  const rowKeys = Object.keys(table);
  const dirs = () =>
    readdirSync(resolve(__dirname), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);

  it('every existing Checkbox, Radio or Switch directory has a row for each of its parts, and no row outlives its directory', () => {
    expect(toggleRowProblems(dirs(), rowKeys)).toEqual([]);
  });

  it('names every part of the three toggles in the core table too (17 parts, each run through the matrix today)', () => {
    const expected = Object.entries(TOGGLE_PARTS).flatMap(([dir, parts]) =>
      parts.map((part) => `core ${dir} (${part})`),
    );
    expect(Object.keys(coreToggleTable).sort()).toEqual(expected.sort());
    expect(expected).toHaveLength(17);
  });

  it('goes red on fixtures: a part without a row, a stale row, and green when complete', () => {
    const complete = TOGGLE_PARTS.Switch!.map((part) => `Switch (${part})`);
    expect(toggleRowProblems(['Switch'], complete)).toEqual([]);
    expect(
      toggleRowProblems(
        ['Switch'],
        complete.filter((key) => key !== 'Switch (Thumb)'),
      ),
    ).toEqual(['Switch exists but has no asChild row for "Thumb"']);
    expect(toggleRowProblems([], ['Switch (Thumb)'])).toEqual([
      'Switch (Thumb) has a row but src/Switch does not exist',
    ]);
    expect(toggleRowProblems(['Checkbox'], [])).toHaveLength(TOGGLE_PARTS.Checkbox!.length);
    expect(toggleRowProblems(['Radio'], ['Radio (Group)', 'Radio (Item)'])).toHaveLength(
      TOGGLE_PARTS.Radio!.length - 2,
    );
  });
});

describe('asChild contract matrix: the F3 rows (PENDING until F3-6..8 add the components)', () => {
  const rowKeys = Object.keys(table);
  const dirs = () =>
    readdirSync(resolve(__dirname), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);

  it('every existing NativeSelect, NumberInput or Slider directory has a row for itself or each of its parts, and no row outlives its directory', () => {
    expect(f3RowProblems(dirs(), rowKeys)).toEqual([]);
  });

  it('names the F3 parts: NativeSelect is one component, Number Input has four parts and Slider has four', () => {
    expect(Object.entries(F3_PARTS).map(([dir, parts]) => f3RowKeys(dir, parts).length)).toEqual([
      1, 4, 4,
    ]);
  });

  it('goes red on fixtures: a part without a row, a missing single-component row, a stale row, and green when complete', () => {
    const slider = f3RowKeys('Slider', F3_PARTS.Slider!);
    expect(f3RowProblems(['Slider'], slider)).toEqual([]);
    expect(
      f3RowProblems(
        ['Slider'],
        slider.filter((key) => key !== 'Slider (Thumb)'),
      ),
    ).toEqual(['Slider exists but has no asChild row "Slider (Thumb)"']);
    expect(f3RowProblems(['NativeSelect'], [])).toEqual([
      'NativeSelect exists but has no asChild row "NativeSelect"',
    ]);
    expect(f3RowProblems(['NativeSelect'], ['NativeSelect'])).toEqual([]);
    expect(f3RowProblems([], ['NumberInput (Increment)'])).toEqual([
      'NumberInput (Increment) has a row but src/NumberInput does not exist',
    ]);
    expect(f3RowProblems(['NumberInput'], [])).toHaveLength(4);
  });
});

describe('asChild contract matrix: the F4 rows (PENDING until F4-5 and F4-6 add the components)', () => {
  const rowKeys = Object.keys(table);
  const dirs = () =>
    readdirSync(resolve(__dirname), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);

  it('every existing SegmentedControl or Select directory has a row for each of its parts, and no row outlives its directory', () => {
    expect(f4RowProblems(dirs(), rowKeys)).toEqual([]);
  });

  it('names the F4 parts: the Segmented Control has two (Root, Item) and the Select eleven (Root renders no element and is not one)', () => {
    expect(Object.entries(F4_PARTS).map(([dir, parts]) => f3RowKeys(dir, parts).length)).toEqual([2, 11]);
    expect(F4_PARTS.Select).not.toContain('Root');
  });

  it('goes red on fixtures: a part without a row, a stale row, a row for the element-less Select.Root, and green when complete', () => {
    const segmented = f3RowKeys('SegmentedControl', F4_PARTS.SegmentedControl!);
    const select = f3RowKeys('Select', F4_PARTS.Select!);
    expect(f4RowProblems(['SegmentedControl', 'Select'], [...segmented, ...select])).toEqual([]);
    expect(
      f4RowProblems(
        ['SegmentedControl'],
        segmented.filter((key) => key !== 'SegmentedControl (Item)'),
      ),
    ).toEqual(['SegmentedControl exists but has no asChild row "SegmentedControl (Item)"']);
    expect(f4RowProblems(['Select'], [])).toHaveLength(11);
    expect(f4RowProblems([], ['Select (Content)'])).toEqual([
      'Select (Content) has a row but src/Select does not exist',
    ]);
    expect(f4RowProblems(['Select'], [...select, 'Select (Root)'])).toEqual([
      'Select (Root) has a row but Select.Root renders no element (it has no asChild)',
    ]);
  });

  // Test-engineer gap: the F4 parts delegate asChild to core, where the scanner cannot see it, and the generic matrix
  // compares class and data attributes with the plain render (equal when asChild is ignored too). The ref test would
  // catch an ignored asChild, but only indirectly: this pins the observable fact, the child element IS the host.
  it.each(Object.keys(table).filter((key) => /^(SegmentedControl|Select) \(/.test(key)))(
    '%s: with asChild the child element is the host, not a wrapper around it',
    (name) => {
      const { C, props, wrap } = table[name]!;
      const { getByTestId } = render(
        place(
          wrap,
          <C {...props} asChild data-testid="host">
            <span>x</span>
          </C>,
        ),
      );
      const host = getByTestId('host');
      // The Trigger row swaps the span for a button (its documented child); every other row keeps the span.
      expect(host.tagName).toBe(name === 'Select (Trigger)' ? 'BUTTON' : 'SPAN');
      expect(host.querySelector('[data-testid="host"]')).toBeNull();
    },
  );
});

describe('asChild contract matrix: the `wrap` capability', () => {
  it('a part that throws outside its Root fails unwrapped and passes through the fixture row wrap', () => {
    const row = fixtureTable['Fixture (Part inside its Root)']!;
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<row.C data-testid="x" />)).toThrow('must be used within FixtureRoot');
    spy.mockRestore();
    const { getByTestId } = render(place(row.wrap, <row.C data-testid="x" />));
    expect(getByTestId('x')).toHaveAttribute('data-state', 'open');
  });
});

describe('asChild contract matrix: the D1 rows (PENDING until D1-1..D1-4 add the components)', () => {
  const rowKeys = Object.keys(table);
  const dirs = () =>
    readdirSync(resolve(__dirname), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);

  it('every existing Kbd, List, DataList or Card directory has a row for itself or each of its parts, and no row outlives its directory', () => {
    expect(d1RowProblems(dirs(), rowKeys)).toEqual([]);
  });

  it('names the D1 parts: Kbd is one element, List has three parts, Data List four and Card six', () => {
    expect(Object.entries(D1_PARTS).map(([dir, parts]) => f3RowKeys(dir, parts).length)).toEqual([
      1, 3, 4, 6,
    ]);
  });

  it('goes red on fixtures: a part without a row, a missing single-element row, a stale row, and green when complete', () => {
    const card = f3RowKeys('Card', D1_PARTS.Card!);
    expect(d1RowProblems(['Card'], card)).toEqual([]);
    expect(
      d1RowProblems(
        ['Card'],
        card.filter((key) => key !== 'Card (Footer)'),
      ),
    ).toEqual(['Card exists but has no asChild row "Card (Footer)"']);
    expect(d1RowProblems(['Kbd'], [])).toEqual(['Kbd exists but has no asChild row "Kbd"']);
    expect(d1RowProblems(['Kbd'], ['Kbd'])).toEqual([]);
    expect(d1RowProblems([], ['DataList (Value)'])).toEqual([
      'DataList (Value) has a row but src/DataList does not exist',
    ]);
    expect(d1RowProblems(['List'], [])).toHaveLength(3);
  });
});

describe('asChild contract matrix: the D2 rows (PENDING until D2-1 and D2-2 add the components)', () => {
  const rowKeys = Object.keys(table);
  const dirs = () =>
    readdirSync(resolve(__dirname), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);

  it('every existing Icon or Tag directory has a row for itself or each of its parts, and no row outlives its directory', () => {
    expect(d2RowProblems(dirs(), rowKeys)).toEqual([]);
  });

  it('names the D2 parts: Icon is one element and Tag has four parts', () => {
    expect(Object.entries(D2_PARTS).map(([dir, parts]) => f3RowKeys(dir, parts).length)).toEqual([1, 4]);
  });

  it('goes red on fixtures: a part without a row, a missing single-element row, a stale row, and green when complete', () => {
    const tag = f3RowKeys('Tag', D2_PARTS.Tag!);
    expect(d2RowProblems(['Tag'], tag)).toEqual([]);
    expect(
      d2RowProblems(
        ['Tag'],
        tag.filter((key) => key !== 'Tag (Group)'),
      ),
    ).toEqual(['Tag exists but has no asChild row "Tag (Group)"']);
    expect(d2RowProblems(['Icon'], [])).toEqual(['Icon exists but has no asChild row "Icon"']);
    expect(d2RowProblems(['Icon'], ['Icon'])).toEqual([]);
    expect(d2RowProblems([], ['Tag (Label)'])).toEqual([
      'Tag (Label) has a row but src/Tag does not exist',
    ]);
    expect(d2RowProblems(['Tag'], [])).toHaveLength(4);
  });
});

describe('asChild contract matrix: the D3 rows (PENDING until D3-1 adds the component)', () => {
  const rowKeys = Object.keys(table);
  const dirs = () =>
    readdirSync(resolve(__dirname), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);

  it('an existing Table directory has a row for each of its 13 parts, and no row outlives it', () => {
    expect(d3RowProblems(dirs(), rowKeys)).toEqual([]);
  });

  it('names the 13 Table parts', () => {
    expect(D3_PARTS.Table).toHaveLength(13);
    expect(f3RowKeys('Table', D3_PARTS.Table!)).toHaveLength(13);
  });

  it('goes red on fixtures: a part without a row, a stale row, and green when complete', () => {
    const all = f3RowKeys('Table', D3_PARTS.Table!);
    expect(d3RowProblems(['Table'], all)).toEqual([]);
    expect(
      d3RowProblems(
        ['Table'],
        all.filter((key) => key !== 'Table (SortButton)'),
      ),
    ).toEqual(['Table exists but has no asChild row "Table (SortButton)"']);
    expect(d3RowProblems([], ['Table (Cell)'])).toEqual([
      'Table (Cell) has a row but src/Table does not exist',
    ]);
    expect(d3RowProblems(['Table'], [])).toHaveLength(13);
  });
});

describe('asChild contract matrix: the FB1 rows (PENDING until FB1-1..FB1-4 add the components)', () => {
  const rowKeys = Object.keys(table);
  const dirs = () =>
    readdirSync(resolve(__dirname), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);

  it('every existing Spinner, Skeleton, Progress or Alert directory has a row for itself or each of its parts, and no row outlives its directory', () => {
    expect(fb1RowProblems(dirs(), rowKeys)).toEqual([]);
  });

  it('names the FB1 parts: Spinner and Skeleton are one element, Progress has five parts and Alert five', () => {
    expect(Object.entries(FB1_PARTS).map(([dir, parts]) => f3RowKeys(dir, parts).length)).toEqual([
      1, 1, 5, 5,
    ]);
  });

  it('goes red on fixtures: a part without a row, a missing single-element row, a stale row, and green when complete', () => {
    const alert = f3RowKeys('Alert', FB1_PARTS.Alert!);
    expect(fb1RowProblems(['Alert'], alert)).toEqual([]);
    expect(
      fb1RowProblems(
        ['Alert'],
        alert.filter((key) => key !== 'Alert (CloseButton)'),
      ),
    ).toEqual(['Alert exists but has no asChild row "Alert (CloseButton)"']);
    expect(fb1RowProblems(['Spinner'], [])).toEqual([
      'Spinner exists but has no asChild row "Spinner"',
    ]);
    expect(fb1RowProblems(['Skeleton'], ['Skeleton'])).toEqual([]);
    expect(fb1RowProblems([], ['Progress (Track)'])).toEqual([
      'Progress (Track) has a row but src/Progress does not exist',
    ]);
    expect(fb1RowProblems(['Progress'], [])).toHaveLength(5);
  });
});
