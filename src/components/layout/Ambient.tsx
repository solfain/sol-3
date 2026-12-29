/**
 * Two-pixel reading progress rule. Driven by a CSS scroll timeline, so it
 * costs nothing on scroll; browsers without support show nothing.
 */
export function ScrollProgress() {
  return (
    <div className="scroll-progress" aria-hidden="true">
      <span className="scroll-progress__fill" />
    </div>
  );
}
