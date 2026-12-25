export function resolveBluefieldControlPlaneMode(search = typeof location !== 'undefined' ? location.search : '') {
  try {
    return new URLSearchParams(search).get('bluefield') === '1';
  } catch {
    return false;
  }
}

export const XENSONAR_BLUEFIELD_CONTROL_PLANE_MODE = resolveBluefieldControlPlaneMode();
