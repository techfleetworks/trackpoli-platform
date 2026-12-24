import "@testing-library/jest-dom/vitest";

// jsdom does not implement ResizeObserver, which Radix primitives (Select/Popper positioning) reference when
// they mount inside a measured container. Provide an inert stub so component tests that render those primitives
// run deterministically; it observes nothing and never fires, which is correct for a layout-less test DOM.
if (typeof globalThis.ResizeObserver === "undefined") {
  class ResizeObserverStub {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
}

// jsdom implements neither scrollIntoView nor the Pointer Capture API, both of which Radix primitives
// (Select trigger/items) call when they open. Provide inert stubs so tests can open a Select and pick an
// option deterministically; they have no layout to scroll or pointer to capture, so no-ops are correct.
// Guard on `Element`: node-environment test files (e.g. API route tests) run this setup with no DOM,
// where `Element` is undefined — referencing it unguarded would throw ReferenceError and fail those suites.
if (typeof Element !== "undefined") {
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = function scrollIntoView(): void {};
  }
  if (!Element.prototype.hasPointerCapture) {
    Element.prototype.hasPointerCapture = function hasPointerCapture(): boolean {
      return false;
    };
  }
  if (!Element.prototype.releasePointerCapture) {
    Element.prototype.releasePointerCapture = function releasePointerCapture(): void {};
  }
}
