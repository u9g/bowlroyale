import * as THREE from 'three';

export class SceneManager {
	scene: THREE.Scene;
	camera: THREE.PerspectiveCamera;
	renderer: THREE.WebGLRenderer;

	constructor(canvas: HTMLCanvasElement) {
		this.scene = new THREE.Scene();
		this.scene.background = new THREE.Color(0x1a1a2e);

		const aspect = canvas.clientWidth / canvas.clientHeight;
		this.camera = new THREE.PerspectiveCamera(60, aspect, 0.1, 100);
		this.camera.position.set(0, 2.5, 3);
		this.camera.lookAt(0, 0, -10);

		this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
		this.renderer.setSize(canvas.clientWidth, canvas.clientHeight);
		this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
		this.renderer.shadowMap.enabled = true;
		this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

		this.setupLighting();
	}

	private setupLighting(): void {
		const ambient = new THREE.AmbientLight(0xffffff, 0.5);
		this.scene.add(ambient);

		const directional = new THREE.DirectionalLight(0xffffff, 0.9);
		directional.position.set(2, 10, 0);
		directional.castShadow = true;
		directional.shadow.mapSize.width = 1024;
		directional.shadow.mapSize.height = 1024;
		directional.shadow.camera.near = 0.5;
		directional.shadow.camera.far = 50;
		directional.shadow.camera.left = -5;
		directional.shadow.camera.right = 5;
		directional.shadow.camera.top = 25;
		directional.shadow.camera.bottom = -25;
		this.scene.add(directional);

		// Fill light from below/behind to reduce harsh shadows
		const fill = new THREE.DirectionalLight(0xffffff, 0.3);
		fill.position.set(-1, 3, 5);
		this.scene.add(fill);
	}

	handleResize(): void {
		const canvas = this.renderer.domElement;
		const width = canvas.clientWidth;
		const height = canvas.clientHeight;
		if (canvas.width !== width || canvas.height !== height) {
			this.renderer.setSize(width, height);
			this.camera.aspect = width / height;
			this.camera.updateProjectionMatrix();
		}
	}

	render(): void {
		this.renderer.render(this.scene, this.camera);
	}

	dispose(): void {
		this.renderer.dispose();
		this.scene.traverse((obj) => {
			if (obj instanceof THREE.Mesh) {
				obj.geometry.dispose();
				if (Array.isArray(obj.material)) {
					obj.material.forEach((m) => m.dispose());
				} else {
					obj.material.dispose();
				}
			}
		});
	}
}
