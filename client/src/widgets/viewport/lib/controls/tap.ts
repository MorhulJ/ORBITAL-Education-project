// OrbitControls handles movement. A pinch or drag must never also select a body,
// even when the final finger returns to its starting point.
export class TapGesture {
  private origin?: { id: number; x: number; y: number }

  start(id: number, x: number, y: number, primary: boolean) {
    this.origin = primary ? { id, x, y } : undefined
  }

  move(id: number, x: number, y: number) {
    const start = this.origin
    if (start && (start.id !== id || Math.hypot(x - start.x, y - start.y) >= 5)) this.cancel()
  }

  finish(id: number, x: number, y: number) {
    this.move(id, x, y)
    const tap = !!this.origin
    this.cancel()
    return tap
  }

  cancel() {
    this.origin = undefined
  }
}
