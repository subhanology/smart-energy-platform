/** Only same-site paths are honoured, so a crafted ?next= link cannot bounce users to another site. */
export function safeRedirectTarget(next) {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : '/';
}
