/**
 * Fixed ambient light behind the whole app: four slow-drifting colour
 * blobs. Purely decorative, hidden from assistive tech, and flattened by
 * the reduced-motion rules in tokens.css.
 */
export function Aurora() {
  return (
    <div className="aurora" aria-hidden="true">
      <span className="aurora__blob aurora__blob--a" />
      <span className="aurora__blob aurora__blob--b" />
      <span className="aurora__blob aurora__blob--c" />
      <span className="aurora__blob aurora__blob--d" />
      <span className="aurora__grid" />
    </div>
  );
}

/**
 * Two-pixel reading progress bar. Driven by a CSS scroll timeline, so it
 * costs nothing on scroll; browsers without support simply show nothing.
 */
export function ScrollProgress() {
  return (
    <div className="scroll-progress" aria-hidden="true">
      <span className="scroll-progress__fill" />
    </div>
  );
}
