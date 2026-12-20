/* The card that shows live camera video, for the Home pop-up and the Security page. A camera's own live_card wins,
   then general.live_card, then AlexxIT's WebRTC card (muted) when installed, then picture-entity. Oriel always sets
   the camera. `chosen` is true when the user picked the card: it then runs its own timer and sizes its own frame. */
const WAIT_MS = 5000;
const picked = (c) => !!c && typeof c === 'object' && !Array.isArray(c) && typeof c.type === 'string' && c.type !== '';

export function liveCardConfig(camera, item, general, hasWebrtc) {
  const own = [item && item.live_card, general && general.live_card].find(picked);
  if (own) return { cfg: { ...own, entity: camera }, chosen: true };
  if (hasWebrtc) return { cfg: { type: 'custom:webrtc-camera', entity: camera, muted: true }, chosen: false };
  return { cfg: { type: 'picture-entity', entity: camera, camera_view: 'live', show_name: false, show_state: false }, chosen: false };
}

export async function createLiveCard(camera, item, general) {
  const { cfg, chosen } = liveCardConfig(camera, item, general, !!customElements.get('webrtc-camera'));
  /* a custom card whose script has not loaded yet: wait a little, else fail (HA would show its own error card and later rebuild the dashboard) */
  if (cfg.type.startsWith('custom:')) {
    const tag = cfg.type.slice(7);
    await Promise.race([customElements.whenDefined(tag), new Promise((_, no) => setTimeout(() => no(new Error(tag + ' is not defined')), WAIT_MS))]);
  }
  const helpers = await window.loadCardHelpers();
  return { card: await helpers.createCardElement(cfg), chosen };
}
