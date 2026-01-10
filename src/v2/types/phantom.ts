/**
 * Phantom types - encode resource lifecycle state in the type system
 */

declare const __phantom: unique symbol;

export type Phantom<T, S> = T & { readonly [__phantom]: S };

export type Acquired = { readonly __state: 'acquired' };
export type Released = { readonly __state: 'released' };
export type Open = { readonly __state: 'open' };
export type Closed = { readonly __state: 'closed' };

/**
 * Type-safe resource wrapper that prevents use-after-release
 */
export type Resource<T, S> = Phantom<T, S>;

export function markAcquired<T>(resource: T): Resource<T, Acquired> {
  return resource as Resource<T, Acquired>;
}

export function markReleased<T>(resource: T): Resource<T, Released> {
  return resource as Resource<T, Released>;
}

export function markOpen<T>(resource: T): Resource<T, Open> {
  return resource as Resource<T, Open>;
}

export function markClosed<T>(resource: T): Resource<T, Closed> {
  return resource as Resource<T, Closed>;
}
