import { createGlobalThemeContract } from '@vanilla-extract/css';
import { buildReference } from './toggleReference.css';

export const checkbox = buildReference(
  'checkbox',
  createGlobalThemeContract({
    bg: 'panux-checkbox-bg',
    borderColor: 'panux-checkbox-border-color',
    accent: 'panux-checkbox-accent',
    mark: 'panux-checkbox-mark',
    radius: 'panux-checkbox-radius',
    size: 'panux-checkbox-size',
    gap: 'panux-checkbox-gap',
    fontSize: 'panux-checkbox-font-size',
    markSize: 'panux-checkbox-mark-size',
  }),
);
