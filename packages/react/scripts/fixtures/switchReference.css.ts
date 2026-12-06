import { createGlobalThemeContract } from '@vanilla-extract/css';
import { buildReference } from './toggleReference.css';

export const switchToggle = buildReference(
  'switch',
  createGlobalThemeContract({
    bg: 'panux-switch-bg',
    borderColor: 'panux-switch-border-color',
    accent: 'panux-switch-accent',
    mark: 'panux-switch-thumb',
    radius: 'panux-switch-radius',
    size: 'panux-switch-size',
    width: 'panux-switch-width',
    gap: 'panux-switch-gap',
    fontSize: 'panux-switch-font-size',
  }),
);
