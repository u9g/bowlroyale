import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import type { PhysicsWorld } from './PhysicsWorld';
import { PIN_HEIGHT, PIN_RADIUS_BASE, PIN_MASS, PIN_DECK_Z, PIN_FALLEN_ANGLE } from './constants';

export class Pin {
	mesh: THREE.Group;
	body: CANNON.Body;
	index: number;
	originalPosition: CANNON.Vec3;
	originalQuaternion: CANNON.Quaternion;
	private physicsWorld: PhysicsWorld;

	constructor(
		index: number,
		position: { x: number; z: number },
		scene: THREE.Scene,
		physicsWorld: PhysicsWorld
	) {
		this.index = index;
		this.physicsWorld = physicsWorld;

		// Build visual pin from multiple parts
		this.mesh = new THREE.Group();

		const whiteMat = new THREE.MeshStandardMaterial({
			color: 0xfafafa,
			roughness: 0.4,
			metalness: 0.05
		});
		const redMat = new THREE.MeshStandardMaterial({
			color: 0xcc0000,
			roughness: 0.3
		});

		// Base/body (wider cylinder)
		const bodyGeo = new THREE.CylinderGeometry(
			PIN_RADIUS_BASE * 0.7,
			PIN_RADIUS_BASE,
			PIN_HEIGHT * 0.55,
			16
		);
		const body = new THREE.Mesh(bodyGeo, whiteMat);
		body.position.y = PIN_HEIGHT * 0.275;
		body.castShadow = true;
		this.mesh.add(body);

		// Neck (narrower)
		const neckGeo = new THREE.CylinderGeometry(
			PIN_RADIUS_BASE * 0.4,
			PIN_RADIUS_BASE * 0.7,
			PIN_HEIGHT * 0.2,
			16
		);
		const neck = new THREE.Mesh(neckGeo, whiteMat);
		neck.position.y = PIN_HEIGHT * 0.65;
		neck.castShadow = true;
		this.mesh.add(neck);

		// Head (sphere)
		const headGeo = new THREE.SphereGeometry(PIN_RADIUS_BASE * 0.5, 16, 16);
		const head = new THREE.Mesh(headGeo, whiteMat);
		head.position.y = PIN_HEIGHT * 0.82;
		head.castShadow = true;
		this.mesh.add(head);

		// Red stripe on neck
		const stripeGeo = new THREE.CylinderGeometry(
			PIN_RADIUS_BASE * 0.55,
			PIN_RADIUS_BASE * 0.6,
			PIN_HEIGHT * 0.05,
			16
		);
		const stripe = new THREE.Mesh(stripeGeo, redMat);
		stripe.position.y = PIN_HEIGHT * 0.58;
		this.mesh.add(stripe);

		// Second red stripe
		const stripe2 = new THREE.Mesh(stripeGeo.clone(), redMat);
		stripe2.position.y = PIN_HEIGHT * 0.53;
		this.mesh.add(stripe2);

		scene.add(this.mesh);

		// Physics body (box approximation — more reliable collisions than cylinder in cannon-es)
		// Slightly wider than visual to ensure chain reaction collisions reach corner pins
		const shape = new CANNON.Box(
			new CANNON.Vec3(PIN_RADIUS_BASE * 1.4, PIN_HEIGHT / 2, PIN_RADIUS_BASE * 1.4)
		);
		this.body = new CANNON.Body({
			mass: PIN_MASS,
			material: physicsWorld.pinMaterial
		});
		// Offset shape downward so the center of mass sits above the geometric center,
		// making pins top-heavy and easier to tip over (like real bowling pins)
		this.body.addShape(shape, new CANNON.Vec3(0, -PIN_HEIGHT * 0.15, 0));
		this.body.allowSleep = true;
		this.body.sleepSpeedLimit = 0.3;
		this.body.sleepTimeLimit = 1;

		// Position at pin deck
		const worldX = position.x;
		const worldZ = PIN_DECK_Z + position.z;
		this.body.position.set(worldX, PIN_HEIGHT / 2, worldZ);
		this.originalPosition = this.body.position.clone();
		this.originalQuaternion = this.body.quaternion.clone();

		physicsWorld.world.addBody(this.body);
		this.update();
	}

	update(): void {
		this.mesh.position.set(
			this.body.position.x,
			this.body.position.y - PIN_HEIGHT / 2,
			this.body.position.z
		);
		this.mesh.quaternion.set(
			this.body.quaternion.x,
			this.body.quaternion.y,
			this.body.quaternion.z,
			this.body.quaternion.w
		);
	}

	isFallen(): boolean {
		// Check tilt: extract up vector from quaternion
		const up = new CANNON.Vec3(0, 1, 0);
		this.body.quaternion.vmult(up, up);
		const tiltAngle = Math.acos(Math.min(1, Math.max(-1, up.y)));
		return tiltAngle > PIN_FALLEN_ANGLE || this.body.position.y < -0.1;
	}

	reset(): void {
		this.body.position.copy(this.originalPosition);
		this.body.quaternion.copy(this.originalQuaternion);
		this.body.velocity.setZero();
		this.body.angularVelocity.setZero();
		this.body.wakeUp();
		this.update();
	}

	removeFromWorld(): void {
		this.physicsWorld.world.removeBody(this.body);
		this.mesh.visible = false;
	}

	addToWorld(): void {
		if (!this.physicsWorld.world.bodies.includes(this.body)) {
			this.physicsWorld.world.addBody(this.body);
		}
		this.mesh.visible = true;
	}

	dispose(): void {
		this.physicsWorld.world.removeBody(this.body);
		this.mesh.parent?.remove(this.mesh);
		this.mesh.traverse((obj) => {
			if (obj instanceof THREE.Mesh) {
				obj.geometry.dispose();
				(obj.material as THREE.Material).dispose();
			}
		});
	}
}
