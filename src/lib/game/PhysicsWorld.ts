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
		(this.world.solver as CANNON.GSSolver).iterations = 10;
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
		const totalLength = LANE_LENGTH + APPROACH_LENGTH + PIN_DECK_LENGTH;
		const body = new CANNON.Body({
			mass: 0,
			shape: new CANNON.Box(new CANNON.Vec3(LANE_WIDTH / 2, 0.025, totalLength / 2)),
			material: this.laneMaterial
		});
		body.position.set(0, -0.025, -(LANE_LENGTH / 2 - APPROACH_LENGTH / 2));
		this.world.addBody(body);

		// Gutter floors (lower than lane)
		for (const side of [-1, 1]) {
			const gutterBody = new CANNON.Body({
				mass: 0,
				shape: new CANNON.Box(new CANNON.Vec3(GUTTER_WIDTH / 2, 0.015, totalLength / 2)),
				material: this.laneMaterial
			});
			gutterBody.position.set(
				side * (LANE_WIDTH / 2 + GUTTER_WIDTH / 2),
				-GUTTER_DEPTH,
				-(LANE_LENGTH / 2 - APPROACH_LENGTH / 2)
			);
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
		const wall = new CANNON.Body({
			mass: 0,
			shape: new CANNON.Box(new CANNON.Vec3(1.5, 1, 0.075)),
			material: this.laneMaterial
		});
		wall.position.set(0, 0.5, PIN_DECK_Z - PIN_DECK_LENGTH - 0.075);
		this.world.addBody(wall);
	}

	step(dt: number): void {
		this.world.step(1 / 60, dt, 3);
	}

	dispose(): void {
		// Remove all bodies
		while (this.world.bodies.length > 0) {
			this.world.removeBody(this.world.bodies[0]);
		}
	}
}
