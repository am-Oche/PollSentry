const KEY = 'pollsentry_device_v1'
let memory = ''

/**
 * A random id for this phone's browser. It is not the phone number or serial number.
 * The server keeps only a hash, to stop one person confirming their own report
 * with a second account.
 */
export function getDeviceId(): string {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved) return saved
  } catch {
    // Storage is blocked: keep one id until the page closes
  }
  if (!memory) {
    memory = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
      byte.toString(16).padStart(2, '0')
    ).join('')
  }
  try {
    localStorage.setItem(KEY, memory)
  } catch {
    // Same as above
  }
  return memory
}
