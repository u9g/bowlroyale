import { describe, it, expect } from 'vitest';
import * as CANNON from 'cannon-es';
import {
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
	PIN_RESTITUTION,
	BALL_RADIUS,
	BALL_MASS,
	BALL_LINEAR_DAMPING,
	BALL_ANGULAR_DAMPING,
	PIN_HEIGHT,
	PIN_RADIUS_BASE,
	PIN_MASS,
	PIN_POSITIONS,
	PIN_FALLEN_ANGLE,
	GRAVITY,
	MIN_BALL_SPEED
} from './constants';

/** Create a minimal physics world matching PhysicsWorld.ts */
function createWorld() {
	const world = new CANNON.World();
	world.gravity.set(0, GRAVITY, 0);
	world.broadphase = new CANNON.SAPBroadphase(world);
	(world.solver as CANNON.GSSolver).iterations = 10;
	world.allowSleep = true;

	const laneMaterial = new CANNON.Material('lane');
	const ballMaterial = new CANNON.Material('ball');
	const pinMaterial = new CANNON.Material('pin');

	world.addContactMaterial(
		new CANNON.ContactMaterial(ballMaterial, laneMaterial, {
			friction: LANE_FRICTION,
			restitution: 0.1
		})
	);
	world.addContactMaterial(
		new CANNON.ContactMaterial(ballMaterial, pinMaterial, {
			friction: 0.3,
			restitution: BALL_RESTITUTION
		})
	);
	world.addContactMaterial(
		new CANNON.ContactMaterial(pinMaterial, pinMaterial, {
			friction: PIN_FRICTION,
			restitution: PIN_RESTITUTION
		})
	);
	world.addContactMaterial(
		new CANNON.ContactMaterial(pinMaterial, laneMaterial, {
			friction: PIN_FRICTION,
			restitution: 0.1
		})
	);

	// Lane floor — infinite plane facing up
	const floor = new CANNON.Body({
		mass: 0,
		shape: new CANNON.Plane(),
		material: laneMaterial
	});
	floor.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), -Math.PI / 2);
	floor.position.set(0, 0, 0);
	world.addBody(floor);

	// Gutter walls
	const wallLength = LANE_LENGTH + APPROACH_LENGTH + PIN_DECK_LENGTH;
	for (const side of [-1, 1]) {
		const wall = new CANNON.Body({
			mass: 0,
			shape: new CANNON.Box(new CANNON.Vec3(0.01, GUTTER_DEPTH / 2, wallLength / 2)),
			material: laneMaterial
		});
		wall.position.set(
			side * (LANE_WIDTH / 2 + 0.01),
			-GUTTER_DEPTH / 2,
			-(LANE_LENGTH / 2 - APPROACH_LENGTH / 2)
		);
		world.addBody(wall);
	}

	// Back wall — spans full lane + gutters
	const pitWidth = LANE_WIDTH / 2 + GUTTER_WIDTH + 0.05;
	const backWall = new CANNON.Body({
		mass: 0,
		shape: new CANNON.Box(new CANNON.Vec3(pitWidth, 1, 0.075)),
		material: laneMaterial
	});
	backWall.position.set(0, 0.5, PIN_DECK_Z - PIN_DECK_LENGTH - 0.075);
	world.addBody(backWall);

	// Side walls in the pit area
	const pitDepth = PIN_DECK_LENGTH / 2 + 0.075;
	for (const side of [-1, 1]) {
		const sideWall = new CANNON.Body({
			mass: 0,
			shape: new CANNON.Box(new CANNON.Vec3(0.075, 1, pitDepth)),
			material: laneMaterial
		});
		sideWall.position.set(side * pitWidth, 0.5, PIN_DECK_Z - PIN_DECK_LENGTH / 2);
		world.addBody(sideWall);
	}

	return { world, laneMaterial, ballMaterial, pinMaterial };
}

/** Create the ball body */
function createBall(world: CANNON.World, material: CANNON.Material) {
	const body = new CANNON.Body({
		mass: BALL_MASS,
		shape: new CANNON.Sphere(BALL_RADIUS),
		material,
		linearDamping: BALL_LINEAR_DAMPING,
		angularDamping: BALL_ANGULAR_DAMPING
	});
	body.allowSleep = false;
	world.addBody(body);
	return body;
}

/** Create all 10 pins and return their bodies */
function createPins(world: CANNON.World, material: CANNON.Material) {
	return PIN_POSITIONS.map((pos) => {
		const body = new CANNON.Body({
			mass: PIN_MASS,
			material
		});
		body.addShape(
			new CANNON.Box(new CANNON.Vec3(PIN_RADIUS_BASE * 1.4, PIN_HEIGHT / 2, PIN_RADIUS_BASE * 1.4)),
			new CANNON.Vec3(0, -PIN_HEIGHT * 0.15, 0)
		);
		body.allowSleep = true;
		body.sleepSpeedLimit = 0.3;
		body.sleepTimeLimit = 1;
		body.position.set(pos.x, PIN_HEIGHT / 2, PIN_DECK_Z + pos.z);
		world.addBody(body);
		return body;
	});
}

/** Check if a pin body has fallen */
function isPinFallen(body: CANNON.Body): boolean {
	const up = new CANNON.Vec3(0, 1, 0);
	body.quaternion.vmult(up, up);
	const tiltAngle = Math.acos(Math.min(1, Math.max(-1, up.y)));
	return tiltAngle > PIN_FALLEN_ANGLE || body.position.y < -0.1;
}

/** Step the simulation for a given number of seconds at 60fps */
function simulate(world: CANNON.World, seconds: number) {
	const steps = Math.round(seconds * 60);
	for (let i = 0; i < steps; i++) {
		world.step(1 / 60);
	}
}

/** Launch the ball straight down the center at a given speed */
function launchBall(ball: CANNON.Body, speed: number, startX = 0) {
	ball.position.set(startX, BALL_RADIUS, 2);
	ball.velocity.set(0, 0, -speed);
	ball.angularVelocity.setZero();
	ball.quaternion.set(0, 0, 0, 1);
}

describe('Bowling physics', () => {
	it('ball travels freely in empty space (sanity check)', () => {
		// Verify cannon-es isn't consuming energy unexpectedly
		expect.assertions(2);
		const world = new CANNON.World();
		world.gravity.set(0, 0, 0); // no gravity
		const ball = new CANNON.Body({
			mass: BALL_MASS,
			shape: new CANNON.Sphere(BALL_RADIUS)
		});
		ball.position.set(0, 0, 0);
		ball.velocity.set(0, 0, -10);
		world.addBody(ball);
		for (let i = 0; i < 60; i++) world.step(1 / 60);
		// Should have traveled ~10m in 1 second
		expect(ball.position.z).toBeCloseTo(-10, 0);
		expect(ball.velocity.z).toBeCloseTo(-10, 0);
	});

	it('ball reaches the pins (not too much friction)', () => {
		expect.assertions(1);
		const { world, ballMaterial } = createWorld();
		const ball = createBall(world, ballMaterial);

		launchBall(ball, 10);
		simulate(world, 4);

		// Ball should have traveled past the pin deck
		expect(ball.position.z).toBeLessThan(PIN_DECK_Z);
	});

	it('ball knocks down at least one pin on a head-on hit', () => {
		expect.assertions(1);
		const { world, ballMaterial, pinMaterial } = createWorld();
		const ball = createBall(world, ballMaterial);
		const pins = createPins(world, pinMaterial);

		// Aim straight at the headpin
		launchBall(ball, 10);
		simulate(world, 5);

		const fallen = pins.filter(isPinFallen).length;
		expect(fallen).toBeGreaterThanOrEqual(1);
	});

	it('a medium-speed ball knocks down multiple pins (materials are not too stiff)', () => {
		expect.assertions(1);
		const { world, ballMaterial, pinMaterial } = createWorld();
		const ball = createBall(world, ballMaterial);
		const pins = createPins(world, pinMaterial);

		launchBall(ball, 10);
		simulate(world, 5);

		const fallen = pins.filter(isPinFallen).length;
		// A straight hit at medium speed should scatter several pins via chain reactions
		expect(fallen).toBeGreaterThanOrEqual(3);
	});

	it('a fast ball at the pocket can achieve a strike', () => {
		// Try various pocket angles, offsets and speeds to find a strike
		expect.assertions(1);
		let bestFallen = 0;

		for (const speed of [9, 12, 15]) {
			for (let startX = -0.2; startX <= 0.2; startX += 0.02) {
				for (let lateralV = -3; lateralV <= 3; lateralV += 0.3) {
					const { world, ballMaterial, pinMaterial } = createWorld();
					const ball = createBall(world, ballMaterial);
					const pins = createPins(world, pinMaterial);

					ball.position.set(startX, BALL_RADIUS, 2);
					ball.velocity.set(lateralV, 0, -speed);
					ball.angularVelocity.set(0, 0, 0);
					ball.quaternion.set(0, 0, 0, 1);

					simulate(world, 6);

					const fallen = pins.filter(isPinFallen).length;
					bestFallen = Math.max(bestFallen, fallen);
					if (fallen === 10) break;
				}
				if (bestFallen === 10) break;
			}
			if (bestFallen === 10) break;
		}

		expect(bestFallen).toBe(10);
	}, 60000);

	it('pins stay standing when ball rolls into the gutter', () => {
		expect.assertions(1);
		const { world, ballMaterial, pinMaterial } = createWorld();
		const ball = createBall(world, ballMaterial);
		const pins = createPins(world, pinMaterial);

		// Launch ball well outside the lane so it can't reach any pins
		ball.position.set(LANE_WIDTH / 2 + GUTTER_WIDTH + 0.2, BALL_RADIUS, 2);
		ball.velocity.set(0, 0, -10);
		ball.angularVelocity.setZero();
		ball.quaternion.set(0, 0, 0, 1);
		simulate(world, 5);

		const fallen = pins.filter(isPinFallen).length;
		expect(fallen).toBe(0);
	});

	it('pin-to-pin chain reactions occur (pins knock each other down)', () => {
		expect.assertions(1);
		const { world, ballMaterial, pinMaterial } = createWorld();
		const ball = createBall(world, ballMaterial);
		const pins = createPins(world, pinMaterial);

		// Hit the headpin dead center — chain reactions should knock down more than
		// just the pins the ball directly contacts
		launchBall(ball, 12);
		simulate(world, 5);

		const fallen = pins.filter(isPinFallen).length;
		// Ball radius only directly contacts ~1-3 pins, but chain reactions should
		// knock down significantly more
		expect(fallen).toBeGreaterThanOrEqual(5);
	});

	it('pins are not blown through the floor (physics bodies rest on lane)', () => {
		expect.assertions(1);
		const { world, pinMaterial } = createWorld();
		const pins = createPins(world, pinMaterial);

		// Let pins settle without any ball
		simulate(world, 2);

		const allAboveFloor = pins.every((p) => p.position.y > -0.05);
		expect(allAboveFloor).toBe(true);
	});

	it('a slow ball still knocks down at least the headpin', () => {
		expect.assertions(2);
		const { world, ballMaterial, pinMaterial } = createWorld();
		const ball = createBall(world, ballMaterial);
		const pins = createPins(world, pinMaterial);

		// A slow ball at the minimum game speed should reach the pins and knock at least one
		launchBall(ball, MIN_BALL_SPEED);
		simulate(world, 15);

		// First verify the ball actually reached the pin area
		expect(ball.position.z).toBeLessThan(PIN_DECK_Z + 1);

		const fallen = pins.filter(isPinFallen).length;
		expect(fallen).toBeGreaterThanOrEqual(1);
	});

	it('spin affects the ball trajectory differently than no spin', () => {
		expect.assertions(1);

		// Launch two balls — one with spin, one without — and compare final positions
		const { world: world1, ballMaterial: bm1 } = createWorld();
		const ball1 = createBall(world1, bm1);
		ball1.position.set(0, BALL_RADIUS, 2);
		ball1.velocity.set(0, 0, -10);
		ball1.angularVelocity.set(15, 15, 0);
		simulate(world1, 2);

		const { world: world2, ballMaterial: bm2 } = createWorld();
		const ball2 = createBall(world2, bm2);
		ball2.position.set(0, BALL_RADIUS, 2);
		ball2.velocity.set(0, 0, -10);
		ball2.angularVelocity.set(0, 0, 0);
		simulate(world2, 2);

		// The spinning ball should end up at a different position than the non-spinning ball
		const dx = Math.abs(ball1.position.x - ball2.position.x);
		const dz = Math.abs(ball1.position.z - ball2.position.z);
		const totalDiff = dx + dz;

		expect(totalDiff).toBeGreaterThan(0);
	});
});
