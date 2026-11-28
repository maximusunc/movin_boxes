// Vite and Vitest load files with ?raw as strings.
declare module "*?raw" {
  const source: string;
  export default source;
}

// Timers exist in every host the engine runs in (browser, worker, Node), but the ES library
// typings leave them out. Declared minimally here so the engine doesn't pull in DOM or Node types.
declare function setTimeout(fn: () => void, ms?: number): number;
declare function clearTimeout(id: number | undefined): void;
