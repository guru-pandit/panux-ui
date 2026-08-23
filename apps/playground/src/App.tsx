import { Container, Heading, Stack, Text, ThemeProvider } from '@panux-ui/react';

export function App() {
  return (
    <ThemeProvider>
      <Container size="md" style={{ paddingTop: 48, paddingBottom: 48 }}>
        <Stack gap="md">
          <Heading level={1} size="xl">
            Panux UI Playground
          </Heading>
          <Text colorScheme="muted">Live dev sandbox for @panux-ui/react components.</Text>
        </Stack>
      </Container>
    </ThemeProvider>
  );
}
