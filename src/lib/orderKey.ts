/** Does this address carry the key that opens somebody's order? */
export function carriesOrderKey(url: string): boolean {
  return /[?&](token|key)=[^&#]/.test(url);
}
