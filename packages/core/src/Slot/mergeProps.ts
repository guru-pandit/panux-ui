/**
 * Merges Slot's own resolved props with the single child's props. A child
 * value of undefined or null counts as unset for every key, so Slot's value
 * stays in place; this is what keeps a recipe className, a style, a data
 * attribute, or a handler alive when the child spells the key out as
 * undefined. For a key the child does set to a defined value, event handlers
 * compose (the child's handler runs first, then Slot's), className
 * concatenates (Slot's value, then the child's), style shallow-merges with the
 * child winning per key, and anything else takes the child's value, falsy
 * values such as false, 0, and an empty string included. See
 * .claude/context/react-patterns.md §asChild.
 */
export function mergeProps(
  slotProps: Record<string, unknown>,
  childProps: Record<string, unknown>,
): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...slotProps };

  for (const key of Object.keys(childProps)) {
    const slotValue = slotProps[key];
    const childValue = childProps[key];

    // Unset child value: leave Slot's value (or its absence) untouched.
    if (childValue == null) continue;

    const isHandler = /^on[A-Z]/.test(key) && typeof slotValue === 'function' && typeof childValue === 'function';

    if (isHandler) {
      merged[key] = (...args: unknown[]) => {
        (childValue as (...a: unknown[]) => void)(...args);
        (slotValue as (...a: unknown[]) => void)(...args);
      };
    } else if (key === 'className' && typeof slotValue === 'string' && typeof childValue === 'string') {
      merged[key] = `${slotValue} ${childValue}`;
    } else if (key === 'style' && isPlainObject(slotValue) && isPlainObject(childValue)) {
      merged[key] = { ...slotValue, ...childValue };
    } else {
      merged[key] = childValue;
    }
  }

  return merged;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
