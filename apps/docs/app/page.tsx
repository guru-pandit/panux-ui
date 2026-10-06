import { Container, Heading, Stack, Text } from '@panux-ui/react';
import Image from 'next/image';
import Link from 'next/link';
import logoMark from '../public/brand/logo-mark.png';
import { ThemeSwitcher } from './ThemeSwitcher';

export default function HomePage() {
  return (
    <Container as="main" size="md" style={{ paddingTop: 48, paddingBottom: 48 }}>
      <Stack gap="md">
        {/* Decorative: the visible heading below carries the name. */}
        <Image src={logoMark} alt="" width={72} height={72} priority />
        <Heading level={1} size="xl">
          Panux UI
        </Heading>
        <Text size="lg" colorScheme="muted">
          The container for your interface.
        </Text>
        <ThemeSwitcher />
        <Text>
          <Link href="/docs">Read the docs →</Link>
        </Text>
      </Stack>
    </Container>
  );
}
