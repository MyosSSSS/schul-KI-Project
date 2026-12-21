export class InputController {
    resolvePad;
    onHover;
    hoveredPad = null;
    activeTouch = null;
    onPointerMove;
    onPointerDown;
    onPointerUp;
    onPointerOut;
    onBlur;
    constructor(resolvePad, onHover) {
        this.resolvePad = resolvePad;
        this.onHover = onHover;
        this.onPointerMove = (event) => {
            if (event.pointerType === "touch") {
                if (this.activeTouch !== null && event.pointerId !== this.activeTouch)
                    return;
                this.activeTouch = event.pointerId;
                if (event.cancelable)
                    event.preventDefault();
            }
            this.update(event.clientX, event.clientY);
        };
        this.onPointerDown = (event) => {
            if (event.pointerType === "mouse")
                return;
            if (this.activeTouch !== null && event.pointerId !== this.activeTouch)
                return;
            this.activeTouch = event.pointerId;
            if (event.cancelable)
                event.preventDefault();
            this.update(event.clientX, event.clientY);
        };
        this.onPointerUp = (event) => {
            if (event.pointerType === "mouse" || event.pointerId !== this.activeTouch)
                return;
            this.activeTouch = null;
            this.setHoveredPad(null);
        };
        this.onPointerOut = (event) => {
            if (event.relatedTarget || event.pointerType === "touch")
                return;
            this.setHoveredPad(null);
        };
        this.onBlur = () => {
            this.activeTouch = null;
            this.setHoveredPad(null);
        };
    }
    update(clientX, clientY) {
        this.setHoveredPad(this.resolvePad(clientX, clientY));
    }
    setHoveredPad(pad) {
        if (pad === this.hoveredPad)
            return;
        this.hoveredPad = pad;
        this.onHover(pad);
    }
    attach() {
        window.addEventListener("pointermove", this.onPointerMove, { passive: false });
        window.addEventListener("pointerdown", this.onPointerDown, { passive: false });
        window.addEventListener("pointerup", this.onPointerUp);
        window.addEventListener("pointercancel", this.onPointerUp);
        window.addEventListener("pointerout", this.onPointerOut);
        window.addEventListener("blur", this.onBlur);
    }
    detach() {
        window.removeEventListener("pointermove", this.onPointerMove);
        window.removeEventListener("pointerdown", this.onPointerDown);
        window.removeEventListener("pointerup", this.onPointerUp);
        window.removeEventListener("pointercancel", this.onPointerUp);
        window.removeEventListener("pointerout", this.onPointerOut);
        window.removeEventListener("blur", this.onBlur);
        this.activeTouch = null;
        this.setHoveredPad(null);
    }
}
