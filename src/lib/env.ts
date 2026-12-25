/**
 * `chrome.storage` and `chrome.webNavigation` exist only inside an installed
 * extension. In a plain browser tab the `chrome` global has no `storage`.
 */
export function isExtension(): boolean {
  return typeof chrome !== 'undefined' && !!chrome.runtime?.id && !!chrome.storage?.local
}
