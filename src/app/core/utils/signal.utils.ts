import { Signal, effect, signal } from '@angular/core';

/** Debounce a signal for search/filter inputs — avoids full-table scans on every keystroke. */
export function debouncedSignal<T>(source: Signal<T>, ms = 200): Signal<T> {
  const debounced = signal(source());
  effect((onCleanup) => {
    const value = source();
    const timer = setTimeout(() => debounced.set(value), ms);
    onCleanup(() => clearTimeout(timer));
  });
  return debounced.asReadonly();
}
