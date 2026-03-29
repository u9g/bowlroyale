import * as CANNON from 'cannon-es';
import {
	GRAVITY,
	LANE_LENGTH,
	LANE_WIDTH,
	GUTTER_WIDTH,
	GUTTER_DEPTH,
	APPROACH_LENGTH,
	PIN_DECK_LENGTH,
	PIN_DECK_Z,
	LANE_FRICTION,
	PIN_FRICTION,
	BALL_RESTITUTION,
	PIN_RESTITUTION
} from './constants';

export class PhysicsWorld {
	world: CANNON.World;
	laneMaterial: CANNON.Material;
	ballMaterial: CANNON.Material;
	pinMaterial: CANNON.Material;

	constructor() {
		this.world = new CANNON.World();
		this.world.gravity.set(0, GRAVITY, 0);
		this.world.broadphase = new CANNON.SAPBroadphase(this.world);
		(this.world.solver as CANNON.GSSolver).iterations = 15;
		this.world.allowSleep = true;

		// Materials
		this.laneMaterial = new CANNON.Material('lane');
		this.ballMaterial = new CANNON.Material('ball');
		this.pinMaterial = new CANNON.Material('pin');

		// Contact materials
		this.world.addContactMaterial(
			new CANNON.ContactMaterial(this.ballMaterial, this.laneMaterial, {
				friction: LANE_FRICTION,
				restitution: 0.1
			})
		);
		this.world.addContactMaterial(
			new CANNON.ContactMaterial(this.ballMaterial, this.pinMaterial, {
				friction: 0.3,
				restitution: BALL_RESTITUTION
			})
		);
		this.world.addContactMaterial(
			new CANNON.ContactMaterial(this.pinMaterial, this.pinMaterial, {
				friction: PIN_FRICTION,
				restitution: PIN_RESTITUTION
			})
		);
		this.world.addContactMaterial(
			new CANNON.ContactMaterial(this.pinMaterial, this.laneMaterial, {
				friction: PIN_FRICTION,
				restitution: 0.1
			})
		);

		this.createLaneFloor();
		this.createGutterWalls();
		this.createBackWall();
	}

	private createLaneFloor(): void {
		// Use an infinite plane for the lane floor — much better sphere-plane
		// collision behavior in cannon-es than box surfaces
		const floor = new CANNON.Body({
			mass: 0,
			shape: new CANNON.Plane(),
			material: this.laneMaterial
		});
		// Plane faces up by default (normal = +z), rotate to face +y
		floor.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), -Math.PI / 2);
		floor.position.set(0, 0, 0);
		this.world.addBody(floor);

		// Gutter floors (lower than lane)
		for (const side of [-1, 1]) {
			const gutterBody = new CANNON.Body({
				mass: 0,
				shape: new CANNON.Plane(),
				material: this.laneMaterial
			});
			gutterBody.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), -Math.PI / 2);
			gutterBody.position.set(side * (LANE_WIDTH / 2 + GUTTER_WIDTH / 2), -GUTTER_DEPTH, 0);
			this.world.addBody(gutterBody);
		}
	}

	private createGutterWalls(): void {
		const totalLength = LANE_LENGTH + APPROACH_LENGTH + PIN_DECK_LENGTH;

		for (const side of [-1, 1]) {
			// Inner gutter wall (lane edge lip)
			const wall = new CANNON.Body({
				mass: 0,
				shape: new CANNON.Box(new CANNON.Vec3(0.01, GUTTER_DEPTH / 2, totalLength / 2)),
				material: this.laneMaterial
			});
			wall.position.set(
				side * (LANE_WIDTH / 2 + 0.01),
				-GUTTER_DEPTH / 2,
				-(LANE_LENGTH / 2 - APPROACH_LENGTH / 2)
			);
			this.world.addBody(wall);

			// Outer rail
			const rail = new CANNON.Body({
				mass: 0,
				shape: new CANNON.Box(new CANNON.Vec3(0.025, 0.15, totalLength / 2)),
				material: this.laneMaterial
			});
			rail.position.set(
				side * (LANE_WIDTH / 2 + GUTTER_WIDTH + 0.025),
				0,
				-(LANE_LENGTH / 2 - APPROACH_LENGTH / 2)
			);
			this.world.addBody(rail);
		}
	}

	private createBackWall(): void {
		const pitWidth = LANE_WIDTH / 2 + GUTTER_WIDTH + 0.05;
		const wallThickness = 0.3;

		// Back wall — spans the full lane + gutters, thick to prevent tunneling
		const wall = new CANNON.Body({
			mass: 0,
			shape: new CANNON.Box(new CANNON.Vec3(pitWidth, 1, wallThickness)),
			material: this.laneMaterial
		});
		wall.position.set(0, 0.5, PIN_DECK_Z - PIN_DECK_LENGTH - wallThickness);
		this.world.addBody(wall);

		// Side walls in the pit area behind the pins to keep the ball contained
		const pitDepth = PIN_DECK_LENGTH / 2 + wallThickness;
		for (const side of [-1, 1]) {
			const sideWall = new CANNON.Body({
				mass: 0,
				shape: new CANNON.Box(new CANNON.Vec3(wallThickness, 1, pitDepth)),
				material: this.laneMaterial
			});
			sideWall.position.set(side * pitWidth, 0.5, PIN_DECK_Z - PIN_DECK_LENGTH / 2);
			this.world.addBody(sideWall);
		}
	}

	step(dt: number): void {
		this.world.step(1 / 60, dt, 5);
	}

	dispose(): void {
		// Remove all bodies
		while (this.world.bodies.length > 0) {
			this.world.removeBody(this.world.bodies[0]);
		}
	}
}
