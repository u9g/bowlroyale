import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import type { PhysicsWorld } from './PhysicsWorld';
import type { LaunchParams } from './types';
import {
	BALL_RADIUS,
	BALL_MASS,
	BALL_LINEAR_DAMPING,
	BALL_ANGULAR_DAMPING,
	BALL_START_Y,
	BALL_START_Z,
	LANE_WIDTH,
	PIN_DECK_Z,
	GUTTER_DEPTH
} from './constants';

export class Ball {
	mesh: THREE.Mesh;
	body: CANNON.Body;
	private physicsWorld: PhysicsWorld;
	private launched = false;

	constructor(scene: THREE.Scene, physicsWorld: PhysicsWorld) {
		this.physicsWorld = physicsWorld;

		// Three.js mesh
		const geo = new THREE.SphereGeometry(BALL_RADIUS, 32, 32);
		const mat = new THREE.MeshStandardMaterial({
			color: 0x8b0000,
			metalness: 0.3,
			roughness: 0.15
		});
		this.mesh = new THREE.Mesh(geo, mat);
		this.mesh.castShadow = true;
		scene.add(this.mesh);

		// Add finger holes as small dark indentations
		const holeMat = new THREE.MeshStandardMaterial({
			color: 0x222222,
			roughness: 0.8
		});
		const holeGeo = new THREE.CircleGeometry(BALL_RADIUS * 0.12, 16);
		const holePositions = [
			{ x: 0, y: 0.06, z: BALL_RADIUS * 0.98 },
			{ x: -0.025, y: 0.03, z: BALL_RADIUS * 0.98 },
			{ x: 0.025, y: 0.03, z: BALL_RADIUS * 0.98 }
		];
		for (const pos of holePositions) {
			const hole = new THREE.Mesh(holeGeo, holeMat);
			hole.position.set(pos.x, pos.y, pos.z);
			hole.lookAt(0, 0, 0);
			hole.lookAt(hole.position.x * 2, hole.position.y * 2, hole.position.z * 2);
			this.mesh.add(hole);
		}

		// Cannon.js body
		this.body = new CANNON.Body({
			mass: BALL_MASS,
			shape: new CANNON.Sphere(BALL_RADIUS),
			material: physicsWorld.ballMaterial,
			linearDamping: BALL_LINEAR_DAMPING,
			angularDamping: BALL_ANGULAR_DAMPING
		});
		this.body.allowSleep = false;
		physicsWorld.world.addBody(this.body);

		this.setStartPosition(0);
	}

	setStartPosition(laneX: number): void {
		const clampedX = Math.max(
			-LANE_WIDTH / 2 + BALL_RADIUS,
			Math.min(LANE_WIDTH / 2 - BALL_RADIUS, laneX)
		);
		this.body.position.set(clampedX, BALL_START_Y, BALL_START_Z);
		this.body.velocity.setZero();
		this.body.angularVelocity.setZero();
		this.body.quaternion.set(0, 0, 0, 1);
		this.launched = false;
		this.update();
	}

	launch(params: LaunchParams): void {
		this.setStartPosition(params.startX);
		this.body.velocity.set(params.direction.x * params.speed, 0, params.direction.z * params.speed);
		this.body.angularVelocity.set(params.spin.x, params.spin.y, params.spin.z);
		this.body.wakeUp();
		this.launched = true;
	}

	update(): void {
		this.mesh.position.set(this.body.position.x, this.body.position.y, this.body.position.z);
		this.mesh.quaternion.set(
			this.body.quaternion.x,
			this.body.quaternion.y,
			this.body.quaternion.z,
			this.body.quaternion.w
		);
	}

	isPastPins(): boolean {
		return this.body.position.z < PIN_DECK_Z - 2;
	}

	isInGutter(): boolean {
		return this.body.position.y < -GUTTER_DEPTH * 0.5;
	}

	isStopped(): boolean {
		return this.launched && this.body.velocity.length() < 0.3;
	}

	isActive(): boolean {
		return this.launched;
	}

	reset(): void {
		this.setStartPosition(0);
	}

	dispose(): void {
		this.physicsWorld.world.removeBody(this.body);
		this.mesh.parent?.remove(this.mesh);
		this.mesh.geometry.dispose();
		(this.mesh.material as THREE.MeshStandardMaterial).dispose();
	}
}
