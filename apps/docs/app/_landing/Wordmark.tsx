import Image from 'next/image';
import Link from 'next/link';
import logoMark from '../../public/brand/logo-mark.png';
import styles from './Wordmark.module.css';

/**
 * The mark plus the lowercase text `panux-ui`. The mark is decorative
 * (`alt=""`): the visible text is the accessible name. Render this inside a
 * link someone else owns (the Fumadocs nav title is already wrapped in one);
 * use `Wordmark` where it must be its own link.
 */
export function WordmarkContent({ markSize = 24 }: { markSize?: number }) {
  return (
    <span className={styles.content}>
      <Image className={styles.mark} src={logoMark} alt="" width={markSize} height={markSize} />
      panux-ui
    </span>
  );
}

/** The wordmark as a link to the landing page; its name is exactly `panux-ui`. */
export function Wordmark({ markSize = 28 }: { markSize?: number }) {
  return (
    <Link href="/" className={styles.link}>
      <WordmarkContent markSize={markSize} />
    </Link>
  );
}
