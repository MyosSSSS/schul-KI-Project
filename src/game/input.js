const KEY_MAP = {
    KeyQ: 0,
    KeyW: 1,
    KeyE: 2,
    KeyA: 3,
    KeyS: 4,
    KeyD: 5,
    KeyZ: 6,
    KeyX: 7,
    KeyC: 8,
    Numpad7: 0,
    Numpad8: 1,
    Numpad9: 2,
    Numpad4: 3,
    Numpad5: 4,
    Numpad6: 5,
    Numpad1: 6,
    Numpad2: 7,
    Numpad3: 8,
};
export class InputController {
    target;
    onPad;
    resolvePad;
    onKeyDown;
    onPointerDown;
    constructor(target, onPad, resolvePad) {
        this.target = target;
        this.onPad = onPad;
        this.resolvePad = resolvePad;
        this.onKeyDown = (event) => {
            if (event.repeat || event.ctrlKey || event.metaKey || event.altKey)
                return;
            const element = event.target;
            if (element instanceof HTMLInputElement ||
                element instanceof HTMLTextAreaElement ||
                (element instanceof HTMLElement && element.isContentEditable)) {
                return;
            }
            const pad = KEY_MAP[event.code];
            if (pad === undefined)
                return;
            event.preventDefault();
            this.onPad(pad);
        };
        this.onPointerDown = (event) => {
            if (event.button !== 0)
                return;
            const pad = this.resolvePad(event.clientX, event.clientY);
            if (pad === null)
                return;
            event.preventDefault();
            this.onPad(pad);
        };
    }
    attach() {
        window.addEventListener("keydown", this.onKeyDown);
        this.target.addEventListener("pointerdown", this.onPointerDown);
    }
    detach() {
        window.removeEventListener("keydown", this.onKeyDown);
        this.target.removeEventListener("pointerdown", this.onPointerDown);
    }
}
