const maps = [];
let counter = 0;
export function nextMapId() {
    counter += 1;
    return "map-" + counter + "-" + Date.now().toString(36);
}
export function listImportedMaps() {
    return maps.slice();
}
export function findImportedMap(id) {
    return maps.find((map) => map.id === id);
}
export function addImportedMap(map) {
    maps.unshift(map);
}
export function removeImportedMap(id) {
    const index = maps.findIndex((map) => map.id === id);
    if (index >= 0)
        maps.splice(index, 1);
}
export function clearImportedMaps() {
    maps.length = 0;
}
