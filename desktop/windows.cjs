// Win32 physical-pixel coordinates throughout. Electron is per-monitor DPI aware.
const ffi = require('./vendor/koffi.node')
const user = ffi.load('user32.dll')
const gdi = ffi.load('gdi32.dll')
const foreground = user.func('uintptr_t GetForegroundWindow()')
const activate = user.func('int SetForegroundWindow(uintptr_t)')
const visible = user.func('int IsWindowVisible(uintptr_t)')
const minimized = user.func('int IsIconic(uintptr_t)')
const owner = user.func('uint32_t GetWindowThreadProcessId(uintptr_t, void *)')
const bounds = user.func('int GetWindowRect(uintptr_t, void *)')
const root = user.func('uintptr_t GetAncestor(uintptr_t, uint32_t)')
const windowAt = user.func('uintptr_t WindowFromPoint(int64_t)')
const cursor = user.func('int GetCursorPos(void *)')
const setCursor = user.func('int SetCursorPos(int, int)')
const keyState = user.func('int16_t GetAsyncKeyState(int)')
const sendInput = user.func('uint32_t SendInput(uint32_t, void *, int)')
const getDC = user.func('uintptr_t GetDC(uintptr_t)')
const releaseDC = user.func('int ReleaseDC(uintptr_t, uintptr_t)')
const createDC = gdi.func('uintptr_t CreateCompatibleDC(uintptr_t)')
const createBitmap = gdi.func('uintptr_t CreateCompatibleBitmap(uintptr_t, int, int)')
const select = gdi.func('uintptr_t SelectObject(uintptr_t, uintptr_t)')
const removeObject = gdi.func('int DeleteObject(uintptr_t)')
const removeDC = gdi.func('int DeleteDC(uintptr_t)')
const copy = gdi.func('int BitBlt(uintptr_t, int, int, int, int, uintptr_t, int, int, uint32_t)')
const pixels = gdi.func('int GetDIBits(uintptr_t, uintptr_t, uint32_t, uint32_t, void *, void *, uint32_t)')

function snapshot({left, top, width, height}) {
  const screen = getDC(0)
  if (!screen) throw Error('Écran inaccessible.')
  let dc, bitmap
  try {
    dc = createDC(screen)
    bitmap = createBitmap(screen, width, height)
    if (!dc || !bitmap) throw Error('Capture indisponible.')
    const old = select(dc, bitmap)
    const copied = copy(dc, 0, 0, width, height, screen, left, top, 0x40cc0020)
    select(dc, old)
    const header = Buffer.alloc(40)
    header.writeUInt32LE(40)
    header.writeInt32LE(width, 4)
    header.writeInt32LE(-height, 8)
    header.writeUInt16LE(1, 12)
    header.writeUInt16LE(32, 14)
    const data = Buffer.alloc(width*height*4)
    if (!copied || pixels(dc, bitmap, 0, height, data, header, 0) !== height)
      throw Error('Capture Windows incomplète.')
    // GDI uses BGRX. The detector expects RGBA.
    for (let i=0; i<data.length; i+=4) {
      const blue = data[i]
      data[i] = data[i+2]
      data[i+2] = blue
      data[i+3] = 255
    }
    return {width, height, data}
  } finally {
    if (bitmap) removeObject(bitmap)
    if (dc) removeDC(dc)
    releaseDC(0, screen)
  }
}

function button(pressed) {
  // INPUT on x64 has an 8-byte header and a 32-byte MOUSEINPUT.
  const input = Buffer.alloc(40)
  input.writeUInt32LE(pressed ? 2 : 4, 20)
  if (sendInput(1, input, input.length) !== 1) throw Error('Windows a refusé la commande souris.')
}

function target(sourceId) {
  const match = /^window:(\d+):/.exec(sourceId)
  const hwnd = match && Number(match[1])
  const pid = Buffer.alloc(4)
  if (!hwnd || !owner(hwnd, pid) || pid.readUInt32LE() === process.pid)
    throw Error('Sélectionne la fenêtre du jeu.')
  const processId = pid.readUInt32LE()
  function rect() {
    const r = Buffer.alloc(16)
    if (!visible(hwnd) || minimized(hwnd) || !owner(hwnd,pid) || pid.readUInt32LE() !== processId || !bounds(hwnd,r))
      throw Error('Fenêtre masquée ou fermée.')
    const left = r.readInt32LE(0), top = r.readInt32LE(4)
    const width = r.readInt32LE(8)-left, height = r.readInt32LE(12)-top
    if (width < 125 || height < 125 || width*height > 18000000)
      throw Error('Redimensionne la fenêtre du jeu.')
    return {left, top, width, height}
  }
  rect()
  return {
    rect, snapshot, button,
    activate: () => activate(hwnd),
    active: () => foreground() === hwnd,
    held: () => keyState(1) < 0,
    contains({x,y}) {
      // POINT is passed by value, packed into one register on Win64.
      const packed = (BigInt(y) << 32n) | BigInt(x >>> 0)
      return root(windowAt(packed), 2) === hwnd
    },
    position() {
      const p = Buffer.alloc(8)
      if (!cursor(p)) throw Error('Curseur inaccessible.')
      return {x:p.readInt32LE(), y:p.readInt32LE(4)}
    },
    move({x,y}) {
      if (!setCursor(x,y)) throw Error('Déplacement refusé.')
    }
  }
}

module.exports = {target}
