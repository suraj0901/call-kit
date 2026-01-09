export class Logger {
  constructor(
    private readonly context: string,
    private readonly debug: boolean = false
  ) {}

  log(message: string, ...args: unknown[]): void {
    if (this.debug) {
      console.log(`[${this.context}] ${message}`, ...args)
    }
  }

  warn(message: string, ...args: unknown[]): void {
    if (this.debug) {
      console.warn(`[${this.context}] ${message}`, ...args)
    }
  }

  error(message: string, ...args: unknown[]): void {
    if (this.debug) {
      console.error(`[${this.context}] ${message}`, ...args)
    }
  }

  group(label: string): void {
    if (this.debug) {
      console.group(`[${this.context}] ${label}`)
    }
  }

  groupEnd(): void {
    if (this.debug) {
      console.groupEnd()
    }
  }
}