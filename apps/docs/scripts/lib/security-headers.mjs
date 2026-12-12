// The response headers the production docs site sends (next.config.ts
// `headers()`; Vercel applies them). One module so the policy is tested
// (scripts/security-headers.test.mjs) and read in one place.
//
// What the Content-Security-Policy does NOT cover, said plainly:
//   * `script-src` allows 'unsafe-inline'. Every page is statically generated
//     and Next writes its RSC payload into the HTML as inline
//     `self.__next_f.push(...)` scripts (a different set on every page: 8 on
//     the landing page, 21 on /docs/components/select), plus its Turbopack
//     bootstrap. Their content is not known when the headers are set, so they
//     can be neither hashed here nor given a nonce without rendering every page
//     per request (which would end static generation). The site's own inline
//     scripts (the next-themes script, ThemeScript and the preview-direction
//     script) are static and could be hashed, but a hash in `script-src` makes
//     browsers ignore 'unsafe-inline' and would then block Next's, so no hash is
//     listed. What the policy still enforces: no script from another origin, no
//     eval, no plugins, no foreign frames, no foreign form targets.
//   * `style-src` allows 'unsafe-inline': React `style={{}}` renders hundreds of
//     inline style attributes per page, which cannot be hashed.
// Revisit when Next can hash inline scripts of static pages (then replace
// 'unsafe-inline' in script-src with the listed hashes).
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "media-src 'self'",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  'upgrade-insecure-requests',
].join('; ');

export const SECURITY_HEADERS = [
  { key: 'Content-Security-Policy', value: CONTENT_SECURITY_POLICY },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
  { key: 'X-Frame-Options', value: 'DENY' },
];
// Strict-Transport-Security is not set here: Vercel adds it on every deployment domain.
