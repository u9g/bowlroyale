import * as THREE from 'three';

export class SceneManager {
	scene: THREE.Scene;
	camera: THREE.PerspectiveCamera;
	renderer: THREE.WebGLRenderer;

	constructor(canvas: HTMLCanvasElement) {
		this.scene = new THREE.Scene();
		this.scene.background = new THREE.Color(0x0a0a12);
		this.scene.fog = new THREE.Fog(0x0a0a12, 15, 30);

		const aspect = canvas.clientWidth / canvas.clientHeight;
		this.camera = new THREE.PerspectiveCamera(55, aspect, 0.05, 100);
		this.camera.position.set(0.15, 0.35, 0.6);
		this.camera.lookAt(0, 0.05, -4);

		this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
		this.renderer.setSize(canvas.clientWidth, canvas.clientHeight);
		this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
		this.renderer.shadowMap.enabled = true;
		this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
		this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
		this.renderer.toneMappingExposure = 0.9;

		this.setupLighting();
	}

	private setupLighting(): void {
		// Dim ambient — bowling alleys are dark overall
		const ambient = new THREE.AmbientLight(0x8888aa, 0.3);
		this.scene.add(ambient);

		// Main overhead light above player's lane
		const mainLight = new THREE.SpotLight(0xfff5e6, 15, 20, Math.PI / 4, 0.5, 1);
		mainLight.position.set(0, 3.8, -2);
		mainLight.target.position.set(0, 0, -4);
		mainLight.castShadow = true;
		mainLight.shadow.mapSize.width = 1024;
		mainLight.shadow.mapSize.height = 1024;
		mainLight.shadow.camera.near = 0.5;
		mainLight.shadow.camera.far = 20;
		this.scene.add(mainLight);
		this.scene.add(mainLight.target);

		// Second spot for pin area
		const pinLight = new THREE.SpotLight(0xfff5e6, 12, 15, Math.PI / 5, 0.6, 1);
		pinLight.position.set(0, 3.8, -7);
		pinLight.target.position.set(0, 0, -8);
		pinLight.castShadow = true;
		pinLight.shadow.mapSize.width = 512;
		pinLight.shadow.mapSize.height = 512;
		this.scene.add(pinLight);
		this.scene.add(pinLight.target);

		// Warm fill light from approach area (simulating overhead fixtures behind player)
		const fillLight = new THREE.PointLight(0xffeedd, 3, 12, 1.5);
		fillLight.position.set(0, 3, 2);
		this.scene.add(fillLight);

		// Subtle colored accent lights from neighboring lanes (cool blue tones)
		for (const side of [-1, 1]) {
			const accentLight = new THREE.PointLight(0x4466cc, 1, 10, 2);
			accentLight.position.set(side * 3, 3, -3);
			this.scene.add(accentLight);
		}

		// Faint glow from score screens area
		const screenGlow = new THREE.PointLight(0x3355ff, 0.5, 6, 2);
		screenGlow.position.set(0, 2.5, 1);
		this.scene.add(screenGlow);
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
