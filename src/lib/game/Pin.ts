import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import type { PhysicsWorld } from './PhysicsWorld';
import {
	PIN_HEIGHT,
	PIN_RADIUS_BASE,
	PIN_MASS,
	PIN_DECK_Z,
	PIN_DECK_LENGTH,
	PIN_FALLEN_ANGLE,
	LANE_WIDTH,
	GUTTER_WIDTH
} from './constants';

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

		// Compound physics body: box for lower body + sphere for head.
		// The sphere sits higher, naturally raising the center of mass
		// to make pins top-heavy and easy to tip (like real bowling pins).
		const bodyShape = new CANNON.Box(
			new CANNON.Vec3(PIN_RADIUS_BASE * 1.3, PIN_HEIGHT * 0.35, PIN_RADIUS_BASE * 1.3)
		);
		const headShape = new CANNON.Sphere(PIN_RADIUS_BASE * 0.8);

		this.body = new CANNON.Body({
			mass: PIN_MASS,
			material: physicsWorld.pinMaterial
		});
		this.body.addShape(bodyShape); // centered on body origin
		this.body.addShape(headShape, new CANNON.Vec3(0, PIN_HEIGHT * 0.3, 0)); // above center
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

	// Pit boundaries — pins must stay within this box
	private static readonly PIT_MIN_Y = -0.05;
	private static readonly PIT_MAX_Z = PIN_DECK_Z + 0.5;
	private static readonly PIT_MIN_Z = PIN_DECK_Z - PIN_DECK_LENGTH - 0.2;
	private static readonly PIT_MAX_X = LANE_WIDTH / 2 + GUTTER_WIDTH;
	private static readonly PIT_MIN_X = -(LANE_WIDTH / 2 + GUTTER_WIDTH);

	update(): void {
		// Hard boundary clamp: no pin body can escape the pit area
		const pos = this.body.position;
		const vel = this.body.velocity;

		if (pos.y < Pin.PIT_MIN_Y) {
			pos.y = Pin.PIT_MIN_Y;
			if (vel.y < 0) vel.y = 0;
		}
		if (pos.z < Pin.PIT_MIN_Z) {
			pos.z = Pin.PIT_MIN_Z;
			if (vel.z < 0) vel.z = 0;
		}
		if (pos.z > Pin.PIT_MAX_Z) {
			pos.z = Pin.PIT_MAX_Z;
			if (vel.z > 0) vel.z = 0;
		}
		if (pos.x > Pin.PIT_MAX_X) {
			pos.x = Pin.PIT_MAX_X;
			if (vel.x > 0) vel.x = 0;
		}
		if (pos.x < Pin.PIT_MIN_X) {
			pos.x = Pin.PIT_MIN_X;
			if (vel.x < 0) vel.x = 0;
		}

		// Extra clamp for standing pins: keep on floor surface
		if (!this.isFallenRaw() && pos.y < PIN_HEIGHT / 2 - 0.02) {
			pos.y = PIN_HEIGHT / 2;
			if (vel.y < 0) vel.y = 0;
		}

		this.mesh.position.set(pos.x, pos.y - PIN_HEIGHT / 2, pos.z);
		this.mesh.quaternion.set(
			this.body.quaternion.x,
			this.body.quaternion.y,
			this.body.quaternion.z,
			this.body.quaternion.w
		);
	}

	/** Raw fallen check without side effects — used by the floor clamp */
	private isFallenRaw(): boolean {
		const up = new CANNON.Vec3(0, 1, 0);
		this.body.quaternion.vmult(up, up);
		const tiltAngle = Math.acos(Math.min(1, Math.max(-1, up.y)));
		return tiltAngle > PIN_FALLEN_ANGLE;
	}

	isFallen(): boolean {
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

	/** Set visual y-position directly (used during pinsetter lowering animation) */
	setVisualPosition(y: number): void {
		this.mesh.position.set(this.originalPosition.x, y - PIN_HEIGHT / 2, this.originalPosition.z);
		this.mesh.quaternion.set(0, 0, 0, 1);
	}

	/** Prepare for lowering: show mesh but remove physics body */
	prepareForLowering(): void {
		this.mesh.visible = true;
		if (this.physicsWorld.world.bodies.includes(this.body)) {
			this.physicsWorld.world.removeBody(this.body);
		}
	}

	/** Finalize after lowering: place body at original position and add to world */
	finalizeLowering(): void {
		this.body.position.copy(this.originalPosition);
		this.body.quaternion.copy(this.originalQuaternion);
		this.body.velocity.setZero();
		this.body.angularVelocity.setZero();
		if (!this.physicsWorld.world.bodies.includes(this.body)) {
			this.physicsWorld.world.addBody(this.body);
		}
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
