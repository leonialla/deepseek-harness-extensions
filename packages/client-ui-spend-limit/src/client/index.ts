/** Shared finance presentation API; the finance plugin owns composition. */
export function apply(): void {}
export { SpendingController, type SpendingState } from './spending-controller.ts'
export { SpendingBanner, type SpendingInjected, SpendingSettings, SpendingSidebar, SpendingToast } from './SpendingView.tsx'
