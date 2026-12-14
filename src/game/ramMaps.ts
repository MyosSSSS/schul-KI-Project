import type { Chart } from "../types";

/**
 * Importierte Rhythia-Maps leben absichtlich nur im Arbeitsspeicher:
 * Sie verschwinden, sobald die Seite neu geladen wird. Die Audiodatei
 * bleibt als dekodierter AudioBuffer im RAM und wird nicht gespeichert.
 */
export interface ImportedMap {
  id: string;
  fileName: string;
  title: string;
  artists: string;
  difficulty: string;
  durationSec: number;
  noteCount: number;
  chart: Chart;
  audio: AudioBuffer;
}

const maps: ImportedMap[] = [];
let counter = 0;

export function nextMapId(): string {
  counter += 1;
  return "map-" + counter + "-" + Date.now().toString(36);
}

export function listImportedMaps(): ImportedMap[] {
  return maps.slice();
}

export function findImportedMap(id: string): ImportedMap | undefined {
  return maps.find((map) => map.id === id);
}

export function addImportedMap(map: ImportedMap): void {
  maps.unshift(map);
}

export function removeImportedMap(id: string): void {
  const index = maps.findIndex((map) => map.id === id);
  if (index >= 0) maps.splice(index, 1);
}

export function clearImportedMaps(): void {
  maps.length = 0;
}
