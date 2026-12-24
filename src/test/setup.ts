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
