import * as THREE from "../../vendor/three.module.min.js";
const PAD_COLORS = [0x22e0ff, 0xff2d95, 0xb6ff3d, 0x22e0ff, 0xff2d95, 0xb6ff3d, 0x22e0ff, 0xff2d95, 0xb6ff3d];
const SPACING = 2.35;
const FALL_HEIGHT = 11.5;
const HIT_Y = 0.28;
function padX(pad) {
    return ((pad % 3) - 1) * SPACING;
}
function padZ(pad) {
    return (Math.floor(pad / 3) - 1) * SPACING;
}
export class GameRenderer {
    container;
    scene;
    camera;
    renderer;
    padMeshes = [];
    padMaterials = [];
    ringMeshes = [];
    ringMaterials = [];
    flash = new Array(9).fill(0);
    noteMeshes = new Map();
    noteGeometry;
    noteMaterials = [];
    glowMaterials = [];
    glowTexture;
    raycaster = new THREE.Raycaster();
    pointer = new THREE.Vector2();
    baseCamera = new THREE.Vector3(0, 7.4, 9.8);
    lookTarget = new THREE.Vector3(0, 0, 0.2);
    clock = new THREE.Clock();
    resizeObserver;
    shake = 0;
    hoveredPad = null;
    disposed = false;
    constructor(container) {
        this.container = container;
        this.renderer = new THREE.WebGLRenderer({
            antialias: true,
            powerPreference: "high-performance",
        });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.15;
        this.renderer.domElement.className = "game-canvas";
        container.appendChild(this.renderer.domElement);
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x05030f);
        this.scene.fog = new THREE.FogExp2(0x05030f, 0.02);
        this.camera = new THREE.PerspectiveCamera(52, 1, 0.1, 120);
        this.camera.position.copy(this.baseCamera);
        this.camera.lookAt(this.lookTarget);
        const ambient = new THREE.AmbientLight(0x6b5a9a, 1.1);
        this.scene.add(ambient);
        const key = new THREE.DirectionalLight(0xffffff, 2.2);
        key.position.set(4, 12, 7);
        this.scene.add(key);
        const neonA = new THREE.PointLight(0xff2d95, 35, 24);
        neonA.position.set(-6, 3, 3);
        this.scene.add(neonA);
        const neonB = new THREE.PointLight(0x22e0ff, 35, 24);
        neonB.position.set(6, 3, 3);
        this.scene.add(neonB);
        this.glowTexture = this.createGlowTexture();
        this.noteGeometry = new THREE.BoxGeometry(1.3, 1.3, 1.3);
        for (const color of PAD_COLORS) {
            this.noteMaterials.push(new THREE.MeshStandardMaterial({
                color,
                emissive: color,
                emissiveIntensity: 0.9,
                metalness: 0.15,
                roughness: 0.3,
            }));
            this.glowMaterials.push(new THREE.SpriteMaterial({
                map: this.glowTexture,
                color,
                transparent: true,
                opacity: 0.5,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
            }));
        }
        this.buildPads();
        this.buildStars();
        this.resizeObserver = new ResizeObserver(() => this.resize());
        this.resizeObserver.observe(container);
        this.resize();
    }
    createGlowTexture() {
        const size = 128;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
            throw new Error("Canvas-2D-Kontext fehlt.");
        }
        const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
        gradient.addColorStop(0, "rgba(255,255,255,0.95)");
        gradient.addColorStop(0.25, "rgba(255,255,255,0.45)");
        gradient.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, size, size);
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        return texture;
    }
    buildPads() {
        const padGeometry = new THREE.BoxGeometry(1.95, 0.16, 1.95);
        const edgesGeometry = new THREE.EdgesGeometry(padGeometry);
        const edgesMaterial = new THREE.LineBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.16,
        });
        const glowPlaneGeometry = new THREE.PlaneGeometry(1.8, 1.8);
        const ringGeometry = new THREE.TorusGeometry(0.96, 0.018, 8, 64);
        for (let i = 0; i < 9; i++) {
            const color = PAD_COLORS[i];
            const group = new THREE.Group();
            group.position.set(padX(i), 0, padZ(i));
            const material = new THREE.MeshStandardMaterial({
                color: 0x120a24,
                emissive: color,
                emissiveIntensity: 0.18,
                metalness: 0.35,
                roughness: 0.35,
            });
            const pad = new THREE.Mesh(padGeometry, material);
            pad.userData.pad = i;
            this.padMeshes.push(pad);
            this.padMaterials.push(material);
            const edges = new THREE.LineSegments(edgesGeometry, edgesMaterial);
            edges.position.y = 0.09;
            const glow = new THREE.Mesh(glowPlaneGeometry, new THREE.MeshBasicMaterial({
                map: this.glowTexture,
                color,
                transparent: true,
                opacity: 0.2,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
            }));
            glow.rotation.x = -Math.PI / 2;
            glow.position.y = 0.11;
            const ringMaterial = new THREE.MeshBasicMaterial({
                color,
                transparent: true,
                opacity: 0.22,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
            });
            const ring = new THREE.Mesh(ringGeometry, ringMaterial);
            ring.rotation.x = -Math.PI / 2;
            ring.position.y = 0.15;
            this.ringMeshes.push(ring);
            this.ringMaterials.push(ringMaterial);
            group.add(pad);
            group.add(edges);
            group.add(glow);
            group.add(ring);
            this.scene.add(group);
        }
    }
    buildStars() {
        const count = 420;
        const positions = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            const radius = 16 + Math.random() * 30;
            const angle = Math.random() * Math.PI * 2;
            positions[i * 3] = Math.cos(angle) * radius;
            positions[i * 3 + 1] = 2 + Math.random() * 20;
            positions[i * 3 + 2] = Math.sin(angle) * radius - 8;
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
        const material = new THREE.PointsMaterial({
            color: 0x8f7bff,
            size: 0.11,
            transparent: true,
            opacity: 0.7,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            sizeAttenuation: true,
        });
        this.scene.add(new THREE.Points(geometry, material));
    }
    render(notes, time = 0, judged, travel = 1.55) {
        if (this.disposed)
            return;
        const delta = Math.min(0.05, this.clock.getDelta());
        for (let i = 0; i < 9; i++) {
            this.flash[i] = Math.max(0, this.flash[i] - delta * 3.6);
            const value = this.flash[i];
            const hovered = this.hoveredPad === i;
            this.padMaterials[i].emissiveIntensity = (hovered ? 0.55 : 0.18) + value * 1.7;
            this.ringMaterials[i].opacity = Math.min(1, (hovered ? 0.85 : 0.22) + value * 0.7);
            this.ringMeshes[i].scale.setScalar((hovered ? 1.06 : 1) + value * 0.1);
        }
        if (notes && judged) {
            this.syncNotes(notes, time, judged, travel);
        }
        this.shake = Math.max(0, this.shake - delta * 1.6);
        const shakeX = (Math.random() - 0.5) * this.shake;
        const shakeY = (Math.random() - 0.5) * this.shake * 0.6;
        this.camera.position.set(this.baseCamera.x + shakeX, this.baseCamera.y + shakeY, this.baseCamera.z);
        this.camera.lookAt(this.lookTarget);
        this.renderer.render(this.scene, this.camera);
    }
    syncNotes(notes, time, judged, travel) {
        const visible = new Set();
        for (let i = 0; i < notes.length; i++) {
            if (judged[i]) {
                this.removeNote(i);
                continue;
            }
            const note = notes[i];
            const until = note.time - time;
            if (until > travel || until < -0.25) {
                this.removeNote(i);
                continue;
            }
            visible.add(i);
            let mesh = this.noteMeshes.get(i);
            if (!mesh) {
                mesh = this.createNote(note.pad);
                this.noteMeshes.set(i, mesh);
                this.scene.add(mesh);
            }
            const progress = Math.max(0, Math.min(1, until / travel));
            mesh.position.set(padX(note.pad), HIT_Y + progress * FALL_HEIGHT, padZ(note.pad));
            mesh.rotation.y = i * 0.37 + time * 0.8;
            const near = Math.max(0, 1 - progress * 5);
            mesh.scale.setScalar(1 + near * 0.18);
        }
        for (const index of Array.from(this.noteMeshes.keys())) {
            if (!visible.has(index)) {
                this.removeNote(index);
            }
        }
    }
    createNote(pad) {
        const mesh = new THREE.Mesh(this.noteGeometry, this.noteMaterials[pad]);
        const glow = new THREE.Sprite(this.glowMaterials[pad]);
        glow.scale.set(3.4, 3.4, 1);
        mesh.add(glow);
        return mesh;
    }
    removeNote(index) {
        const mesh = this.noteMeshes.get(index);
        if (!mesh)
            return;
        this.scene.remove(mesh);
        this.noteMeshes.delete(index);
    }
    flashPad(pad, judgment) {
        const strength = judgment === "miss" ? 1.25 : 1;
        this.flash[pad] = Math.max(this.flash[pad] ?? 0, strength);
        if (judgment === "miss") {
            this.shake = Math.max(this.shake, 0.18);
        }
    }
    pulsePad(pad) {
        this.flash[pad] = Math.max(this.flash[pad] ?? 0, 0.3);
    }
    setHoveredPad(pad) {
        this.hoveredPad = pad;
    }
    padFromScreen(clientX, clientY) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0)
            return null;
        if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom)
            return null;
        this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.pointer, this.camera);
        const hits = this.raycaster.intersectObjects(this.padMeshes, false);
        const pad = hits[0]?.object.userData.pad;
        return typeof pad === "number" ? pad : null;
    }
    resize() {
        const width = this.container.clientWidth || window.innerWidth;
        const height = this.container.clientHeight || window.innerHeight;
        this.renderer.setSize(width, height, false);
        this.camera.aspect = width / Math.max(1, height);
        this.camera.updateProjectionMatrix();
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        this.resizeObserver.disconnect();
        const geometries = new Set();
        const materials = new Set();
        this.scene.traverse((object) => {
            const mesh = object;
            if (mesh.geometry)
                geometries.add(mesh.geometry);
            const material = mesh.material;
            if (Array.isArray(material)) {
                for (const entry of material)
                    materials.add(entry);
            }
            else if (material) {
                materials.add(material);
            }
        });
        for (const geometry of geometries)
            geometry.dispose();
        for (const material of materials)
            material.dispose();
        this.glowTexture.dispose();
        this.noteGeometry.dispose();
        for (const material of this.noteMaterials)
            material.dispose();
        for (const material of this.glowMaterials)
            material.dispose();
        for (const material of this.padMaterials)
            material.dispose();
        for (const material of this.ringMaterials)
            material.dispose();
        this.renderer.dispose();
        this.renderer.domElement.remove();
        this.noteMeshes.clear();
    }
}
