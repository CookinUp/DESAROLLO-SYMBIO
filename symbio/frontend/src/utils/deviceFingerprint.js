export async function getDeviceFingerprint() {
  const key = 'symbio_device_fp'; let fp = localStorage.getItem(key); if (fp) return fp
  const nav = window.navigator
  const parts = [nav.userAgent, nav.language, screen.width + 'x' + screen.height, screen.colorDepth, new Date().getTimezoneOffset(), nav.hardwareConcurrency || 0, nav.platform || '']
  fp = btoa(parts.join('|')).replace(/[^a-zA-Z0-9]/g, '').substring(0, 32)
  localStorage.setItem(key, fp); return fp
}
