import {
  Container,
  Heading,
  Stack,
  Text,
  ThemeProvider,
  useTheme,
  type ThemePreference,
} from '@panux-ui/react';

const choices: ThemePreference[] = ['light', 'dark', 'contrast', 'system'];

// A live, client-only uncontrolled target for the ThemeProvider: the choice is
// stored on click, survives a reload, and `system` follows the OS.
function ThemeToggle() {
  const { theme, resolvedTheme, setTheme } = useTheme();
  return (
    <div role="group" aria-label="Theme">
      {choices.map((choice) => (
        <button
          key={choice}
          type="button"
          aria-pressed={theme === choice}
          onClick={() => setTheme(choice)}
        >
          {choice}
        </button>
      ))}
      <Text colorScheme="muted">Applied: {resolvedTheme}</Text>
    </div>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <Container size="md" style={{ paddingTop: 48, paddingBottom: 48 }}>
        <Stack gap="md">
          <Heading level={1} size="xl">
            Panux UI Playground
          </Heading>
          <Text colorScheme="muted">Live dev sandbox for @panux-ui/react components.</Text>
          <ThemeToggle />
        </Stack>
      </Container>
    </ThemeProvider>
  );
}
