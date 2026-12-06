import { createGlobalThemeContract } from '@vanilla-extract/css';
import { buildReference } from './toggleReference.css';

export const radio = buildReference(
  'radio',
  createGlobalThemeContract({
    bg: 'panux-radio-bg',
    borderColor: 'panux-radio-border-color',
    accent: 'panux-radio-accent',
    mark: 'panux-radio-mark',
    size: 'panux-radio-size',
    gap: 'panux-radio-gap',
    fontSize: 'panux-radio-font-size',
    markSize: 'panux-radio-mark-size',
  }),
);
