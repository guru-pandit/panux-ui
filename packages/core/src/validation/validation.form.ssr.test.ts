// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  formDataToObject,
  issuesToErrors,
  schemaFormValidator,
  type FormErrors,
} from './validation';

describe('the form helpers in a node (server) environment', () => {
  it('the test really runs without a DOM', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
  });

  it('a Server Action flow works with no window or document: formDataToObject, a schema, issuesToErrors', async () => {
    const schema = z.object({ email: z.string().email('Bad email'), tag: z.array(z.string()).min(2, 'Two tags') });
    async function action(formData: FormData): Promise<FormErrors | undefined> {
      const result = await schema['~standard'].validate(formDataToObject(formData, { arrays: ['tag'] }));
      return result.issues ? issuesToErrors(result.issues) : undefined;
    }
    const data = new FormData();
    data.append('email', 'nope');
    data.append('tag', 'one');
    await expect(action(data)).resolves.toEqual({ email: 'Bad email', tag: 'Two tags' });
    data.set('email', 'a@b.co');
    data.append('tag', 'two');
    await expect(action(data)).resolves.toBeUndefined();
  });

  it('schemaFormValidator runs in node, synchronously for a synchronous schema', () => {
    const validate = schemaFormValidator(z.object({ name: z.string().min(1, 'Required') }));
    const data = new FormData();
    data.append('name', '');
    const result = validate(data, { signal: new AbortController().signal });
    expect(result).toEqual({ name: 'Required' });
  });

  it('the result of issuesToErrors survives structured cloning, which is what a Server Action boundary needs', () => {
    const errors = issuesToErrors([{ message: 'Bad', path: ['__proto__'] }, { message: 'Worse', path: ['a', 0] }]);
    const clone = structuredClone(errors);
    expect(clone).toEqual(errors);
    expect(Object.keys(clone)).toEqual(['__proto__', 'a.0']);
    expect(Object.getPrototypeOf(clone)).toBe(Object.prototype);
  });
});
