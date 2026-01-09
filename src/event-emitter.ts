export type EventMap = Record<string, (...args: unknown[]) => void> & {
  [K: string]: (...args: unknown[]) => void
}

export class TypedEventEmitter<T extends EventMap> {
  private readonly listeners = new Map<keyof T, Set<T[keyof T]>>()

  on<K extends keyof T>(event: K, handler: T[K]): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set())
    }
    this.listeners.get(event)!.add(handler)
  }

  off<K extends keyof T>(event: K, handler: T[K]): void {
    const eventListeners = this.listeners.get(event)
    if (eventListeners) {
      eventListeners.delete(handler)
      if (eventListeners.size === 0) {
        this.listeners.delete(event)
      }
    }
  }

  emit<K extends keyof T>(event: K, ...args: Parameters<T[K]>): void {
    const eventListeners = this.listeners.get(event)
    if (eventListeners) {
      for (const handler of eventListeners) {
        try {
          handler(...args)
        } catch (error) {
          console.error('Event handler error:', error)
        }
      }
    }
  }

  removeAllListeners(): void {
    this.listeners.clear()
  }
}