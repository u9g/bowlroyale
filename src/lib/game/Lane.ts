import * as THREE from 'three';
import {
	LANE_LENGTH,
	LANE_WIDTH,
	GUTTER_WIDTH,
	GUTTER_DEPTH,
	APPROACH_LENGTH,
	PIN_DECK_LENGTH,
	PIN_DECK_Z
} from './constants';

// Environment constants
const LANE_PITCH = LANE_WIDTH + GUTTER_WIDTH * 2 + 0.15; // center-to-center distance between lanes
const NEIGHBOR_LANES = 3; // lanes on each side of player's lane
const BUILDING_DEPTH = LANE_LENGTH + APPROACH_LENGTH + PIN_DECK_LENGTH + 4;
const BUILDING_WIDTH = LANE_PITCH * (NEIGHBOR_LANES * 2 + 1) + 3;
const CEILING_HEIGHT = 4;
const APPROACH_AREA_DEPTH = 3; // seating/approach area behind foul line

export class Lane {
	group: THREE.Group;

	constructor(scene: THREE.Scene) {
		this.group = new THREE.Group();

		// Build the player's lane
		this.createLaneFloor(0);
		this.createGutters(0);
		this.createPinDeck(0);
		this.createBackWall(0);
		this.createLaneArrows(0);
		this.createSideRails(0);

		// Build neighboring lanes (visual only)
		for (let i = 1; i <= NEIGHBOR_LANES; i++) {
			for (const side of [-1, 1]) {
				const offset = side * i * LANE_PITCH;
				this.createLaneFloor(offset);
				this.createGutters(offset);
				this.createPinDeck(offset);
				this.createBackWall(offset);
				this.createSideRails(offset);
				this.createNeighborPins(offset);
			}
		}

		// Building structure
		this.createBuildingFloor();
		this.createBuildingWalls();
		this.createCeiling();
		this.createOverheadLights();
		this.createSeatingArea();
		this.createBallReturns();
		this.createScoreScreens();

		scene.add(this.group);
	}

	// --- Player lane components (parameterized by x-offset) ---

	private createLaneFloor(offsetX: number): void {
		const totalLength = LANE_LENGTH + APPROACH_LENGTH;
		const texture = Lane.createLaneTexture();
		const mat = new THREE.MeshStandardMaterial({
			map: texture,
			roughness: 0.22,
			metalness: 0.02
		});
		const geo = new THREE.BoxGeometry(LANE_WIDTH, 0.05, totalLength);
		const mesh = new THREE.Mesh(geo, mat);
		mesh.position.set(offsetX, -0.025, -(LANE_LENGTH / 2 - APPROACH_LENGTH / 2));
		mesh.receiveShadow = true;
		this.group.add(mesh);
	}

	/** Procedural wood-plank lane texture — all boards baked into one image */
	private static createLaneTexture(): THREE.CanvasTexture {
		const W = 256;
		const H = 512;
		const canvas = document.createElement('canvas');
		canvas.width = W;
		canvas.height = H;
		const ctx = canvas.getContext('2d')!;

		const rand = (s: number) => {
			const x = Math.sin(s * 127.1 + 311.7) * 43758.5453;
			return x - Math.floor(x);
		};

		const boardCount = 8;
		const boardW = W / boardCount;

		for (let b = 0; b < boardCount; b++) {
			const bx = b * boardW;

			// Per-board color variation
			const hue = 33 + rand(b * 7) * 10 - 5;
			const sat = 50 + rand(b * 13) * 15;
			const light = 60 + rand(b * 19) * 12 - 6;

			// Fill board base
			ctx.fillStyle = `hsl(${hue}, ${sat}%, ${light}%)`;
			ctx.fillRect(bx, 0, boardW, H);

			// Grain lines running lengthwise (vertical in texture = along the lane)
			for (let y = 0; y < H; y += 2) {
				if (rand(y * 0.07 + b * 3.1) > 0.6) {
					const gl = light - 3 - rand(y * 0.13 + b) * 5;
					ctx.fillStyle = `hsl(${hue - 2}, ${sat + 5}%, ${gl}%)`;
					const gx = bx + rand(y * 0.2 + b * 11) * (boardW - 2) + 1;
					ctx.fillRect(gx, y, 1 + rand(y + b) * 2, 2);
				}
			}

			// Board seam (dark thin line on right edge)
			ctx.fillStyle = `hsl(${hue - 5}, ${sat - 10}%, ${light - 18}%)`;
			ctx.fillRect(bx + boardW - 0.8, 0, 0.8, H);
		}

		const texture = new THREE.CanvasTexture(canvas);
		texture.wrapS = THREE.ClampToEdgeWrapping;
		texture.wrapT = THREE.RepeatWrapping;
		texture.repeat.set(1, 2);
		texture.anisotropy = 8;
		return texture;
	}

	private createGutters(offsetX: number): void {
		const totalLength = LANE_LENGTH + APPROACH_LENGTH;
		const gutterMat = new THREE.MeshStandardMaterial({
			color: 0x6b5b45,
			roughness: 0.6,
			metalness: 0.1
		});

		for (const side of [-1, 1]) {
			const floorGeo = new THREE.BoxGeometry(GUTTER_WIDTH, 0.03, totalLength);
			const floor = new THREE.Mesh(floorGeo, gutterMat);
			floor.position.set(
				offsetX + side * (LANE_WIDTH / 2 + GUTTER_WIDTH / 2),
				-GUTTER_DEPTH,
				-(LANE_LENGTH / 2 - APPROACH_LENGTH / 2)
			);
			floor.receiveShadow = true;
			this.group.add(floor);

			const wallGeo = new THREE.BoxGeometry(0.02, GUTTER_DEPTH, totalLength);
			const wall = new THREE.Mesh(wallGeo, gutterMat);
			wall.position.set(
				offsetX + side * (LANE_WIDTH / 2 + 0.01),
				-GUTTER_DEPTH / 2,
				-(LANE_LENGTH / 2 - APPROACH_LENGTH / 2)
			);
			this.group.add(wall);
		}
	}

	private createPinDeck(offsetX: number): void {
		const geo = new THREE.BoxGeometry(LANE_WIDTH + GUTTER_WIDTH * 2, 0.05, PIN_DECK_LENGTH);
		const mat = new THREE.MeshStandardMaterial({
			color: 0xf5deb3,
			roughness: 0.25,
			metalness: 0.05
		});
		const mesh = new THREE.Mesh(geo, mat);
		mesh.position.set(offsetX, -0.025, PIN_DECK_Z - PIN_DECK_LENGTH / 2);
		mesh.receiveShadow = true;
		this.group.add(mesh);
	}

	private createBackWall(offsetX: number): void {
		const geo = new THREE.BoxGeometry(LANE_WIDTH + GUTTER_WIDTH * 2 + 0.15, 1.5, 0.15);
		const mat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.8 });
		const mesh = new THREE.Mesh(geo, mat);
		mesh.position.set(offsetX, 0.5, PIN_DECK_Z - PIN_DECK_LENGTH - 0.075);
		this.group.add(mesh);
	}

	private createLaneArrows(offsetX: number): void {
		const arrowZ = -3;
		const arrowSpacing = LANE_WIDTH / 8;
		const arrowMat = new THREE.MeshStandardMaterial({ color: 0x8b4513, roughness: 0.3 });

		for (let i = 0; i < 7; i++) {
			const x = offsetX - LANE_WIDTH / 2 + arrowSpacing * (i + 1);
			const shape = new THREE.Shape();
			shape.moveTo(0, 0.08);
			shape.lineTo(-0.02, 0);
			shape.lineTo(0.02, 0);
			shape.closePath();

			const geo = new THREE.ShapeGeometry(shape);
			const arrow = new THREE.Mesh(geo, arrowMat);
			arrow.rotation.x = -Math.PI / 2;
			arrow.position.set(x, 0.001, arrowZ);
			this.group.add(arrow);
		}
	}

	private createSideRails(offsetX: number): void {
		const totalLength = LANE_LENGTH + APPROACH_LENGTH;
		const railMat = new THREE.MeshStandardMaterial({
			color: 0x555555,
			roughness: 0.6,
			metalness: 0.3
		});

		for (const side of [-1, 1]) {
			const geo = new THREE.BoxGeometry(0.05, 0.15, totalLength);
			const rail = new THREE.Mesh(geo, railMat);
			rail.position.set(
				offsetX + side * (LANE_WIDTH / 2 + GUTTER_WIDTH + 0.025),
				0,
				-(LANE_LENGTH / 2 - APPROACH_LENGTH / 2)
			);
			this.group.add(rail);
		}
	}

	/** Static decorative pins on neighboring lanes */
	private createNeighborPins(offsetX: number): void {
		const whiteMat = new THREE.MeshStandardMaterial({
			color: 0xfafafa,
			roughness: 0.4
		});
		const redMat = new THREE.MeshStandardMaterial({ color: 0xcc0000, roughness: 0.3 });

		// Simple pin representation — just cylinders with a red band
		for (let row = 0; row < 4; row++) {
			const pinsInRow = row + 1;
			for (let col = 0; col < pinsInRow; col++) {
				const x = offsetX + (col - (pinsInRow - 1) / 2) * 0.2;
				const z = PIN_DECK_Z + row * 0.17;

				const bodyGeo = new THREE.CylinderGeometry(0.03, 0.05, 0.3, 8);
				const body = new THREE.Mesh(bodyGeo, whiteMat);
				body.position.set(x, 0.15, z);
				body.castShadow = true;
				this.group.add(body);

				// Red stripe
				const stripeGeo = new THREE.CylinderGeometry(0.035, 0.038, 0.03, 8);
				const stripe = new THREE.Mesh(stripeGeo, redMat);
				stripe.position.set(x, 0.22, z);
				this.group.add(stripe);
			}
		}
	}

	// --- Building environment ---

	private createBuildingFloor(): void {
		// Main floor extending behind approach area and between lanes
		const floorGeo = new THREE.BoxGeometry(BUILDING_WIDTH, 0.08, BUILDING_DEPTH);
		const floorMat = new THREE.MeshStandardMaterial({
			color: 0x2a2a35,
			roughness: 0.7,
			metalness: 0.1
		});
		const floor = new THREE.Mesh(floorGeo, floorMat);
		floor.position.set(0, -0.09, -(BUILDING_DEPTH / 2 - APPROACH_AREA_DEPTH));
		floor.receiveShadow = true;
		this.group.add(floor);

		// Carpeted approach area (behind the foul line)
		const carpetGeo = new THREE.BoxGeometry(BUILDING_WIDTH, 0.06, APPROACH_AREA_DEPTH + 1);
		const carpetMat = new THREE.MeshStandardMaterial({
			color: 0x1a3a5c,
			roughness: 0.9,
			metalness: 0
		});
		const carpet = new THREE.Mesh(carpetGeo, carpetMat);
		carpet.position.set(0, -0.08, APPROACH_AREA_DEPTH / 2 + 0.5);
		carpet.receiveShadow = true;
		this.group.add(carpet);
	}

	private createBuildingWalls(): void {
		const wallMat = new THREE.MeshStandardMaterial({
			color: 0x1e1e2a,
			roughness: 0.8,
			metalness: 0.05
		});

		const wallHeight = CEILING_HEIGHT;
		const halfWidth = BUILDING_WIDTH / 2;

		// Left wall
		const leftGeo = new THREE.BoxGeometry(0.2, wallHeight, BUILDING_DEPTH);
		const leftWall = new THREE.Mesh(leftGeo, wallMat);
		leftWall.position.set(-halfWidth, wallHeight / 2, -(BUILDING_DEPTH / 2 - APPROACH_AREA_DEPTH));
		this.group.add(leftWall);

		// Right wall
		const rightWall = new THREE.Mesh(leftGeo, wallMat);
		rightWall.position.set(halfWidth, wallHeight / 2, -(BUILDING_DEPTH / 2 - APPROACH_AREA_DEPTH));
		this.group.add(rightWall);

		// Back wall (behind pins)
		const backGeo = new THREE.BoxGeometry(BUILDING_WIDTH, wallHeight, 0.2);
		const backWall = new THREE.Mesh(backGeo, wallMat);
		backWall.position.set(0, wallHeight / 2, -(BUILDING_DEPTH - APPROACH_AREA_DEPTH));
		this.group.add(backWall);

		// Front wall (behind player, with gap for entrance)
		const frontZ = APPROACH_AREA_DEPTH + 1;
		const frontGeo = new THREE.BoxGeometry(BUILDING_WIDTH, wallHeight, 0.2);
		const frontWall = new THREE.Mesh(frontGeo, wallMat);
		frontWall.position.set(0, wallHeight / 2, frontZ);
		this.group.add(frontWall);

		// Accent trim along base of walls
		const trimMat = new THREE.MeshStandardMaterial({
			color: 0x4a1a6b,
			roughness: 0.5,
			emissive: 0x1a0a2b,
			emissiveIntensity: 0.3
		});
		const trimGeo = new THREE.BoxGeometry(0.22, 0.12, BUILDING_DEPTH);
		for (const side of [-1, 1]) {
			const trim = new THREE.Mesh(trimGeo, trimMat);
			trim.position.set(side * halfWidth, 0.06, -(BUILDING_DEPTH / 2 - APPROACH_AREA_DEPTH));
			this.group.add(trim);
		}
	}

	private createCeiling(): void {
		const ceilGeo = new THREE.BoxGeometry(BUILDING_WIDTH, 0.15, BUILDING_DEPTH);
		const ceilMat = new THREE.MeshStandardMaterial({
			color: 0x111118,
			roughness: 0.9,
			metalness: 0
		});
		const ceiling = new THREE.Mesh(ceilGeo, ceilMat);
		ceiling.position.set(0, CEILING_HEIGHT, -(BUILDING_DEPTH / 2 - APPROACH_AREA_DEPTH));
		this.group.add(ceiling);
	}

	private createOverheadLights(): void {
		// Fluorescent-style light fixtures above each lane
		const totalLanes = NEIGHBOR_LANES * 2 + 1;
		const lightFixtureMat = new THREE.MeshStandardMaterial({
			color: 0xffffff,
			emissive: 0xeeeeff,
			emissiveIntensity: 0.8,
			roughness: 0.2
		});

		for (let i = 0; i < totalLanes; i++) {
			const laneX = (i - NEIGHBOR_LANES) * LANE_PITCH;

			// Two light strips per lane (front and mid)
			for (const z of [-2, -5]) {
				const fixtureGeo = new THREE.BoxGeometry(0.8, 0.04, 0.15);
				const fixture = new THREE.Mesh(fixtureGeo, lightFixtureMat);
				fixture.position.set(laneX, CEILING_HEIGHT - 0.1, z);
				this.group.add(fixture);

				// Thin mounting bar
				const barGeo = new THREE.BoxGeometry(0.03, 0.15, 0.03);
				const barMat = new THREE.MeshStandardMaterial({ color: 0x444444 });
				const bar = new THREE.Mesh(barGeo, barMat);
				bar.position.set(laneX, CEILING_HEIGHT - 0.17, z);
				this.group.add(bar);
			}
		}
	}

	private createSeatingArea(): void {
		const seatMat = new THREE.MeshStandardMaterial({
			color: 0xcc3333,
			roughness: 0.6,
			metalness: 0.1
		});
		const frameMat = new THREE.MeshStandardMaterial({
			color: 0x333333,
			roughness: 0.4,
			metalness: 0.5
		});
		const tableMat = new THREE.MeshStandardMaterial({
			color: 0x2a2a2a,
			roughness: 0.3,
			metalness: 0.4
		});

		const totalLanes = NEIGHBOR_LANES * 2 + 1;
		for (let i = 0; i < totalLanes; i++) {
			const laneX = (i - NEIGHBOR_LANES) * LANE_PITCH;

			// Bench seat
			const seatGeo = new THREE.BoxGeometry(LANE_PITCH * 0.7, 0.12, 0.5);
			const seat = new THREE.Mesh(seatGeo, seatMat);
			seat.position.set(laneX, 0.4, APPROACH_LENGTH + 0.6);
			seat.castShadow = true;
			this.group.add(seat);

			// Seat back
			const backGeo = new THREE.BoxGeometry(LANE_PITCH * 0.7, 0.5, 0.08);
			const back = new THREE.Mesh(backGeo, seatMat);
			back.position.set(laneX, 0.6, APPROACH_LENGTH + 0.84);
			this.group.add(back);

			// Seat frame/legs
			for (const side of [-1, 1]) {
				const legGeo = new THREE.BoxGeometry(0.06, 0.4, 0.5);
				const leg = new THREE.Mesh(legGeo, frameMat);
				leg.position.set(laneX + side * (LANE_PITCH * 0.35 - 0.03), 0.2, APPROACH_LENGTH + 0.6);
				this.group.add(leg);
			}

			// Small console/table in front of seats
			const tableGeo = new THREE.BoxGeometry(LANE_PITCH * 0.5, 0.06, 0.35);
			const table = new THREE.Mesh(tableGeo, tableMat);
			table.position.set(laneX, 0.65, APPROACH_LENGTH + 0.2);
			this.group.add(table);

			// Table leg
			const tableLegGeo = new THREE.BoxGeometry(0.06, 0.65, 0.06);
			const tableLeg = new THREE.Mesh(tableLegGeo, frameMat);
			tableLeg.position.set(laneX, 0.32, APPROACH_LENGTH + 0.2);
			this.group.add(tableLeg);
		}
	}

	private createBallReturns(): void {
		// Ball return machines between each pair of lanes
		const returnMat = new THREE.MeshStandardMaterial({
			color: 0x222222,
			roughness: 0.3,
			metalness: 0.6
		});
		const hoodMat = new THREE.MeshStandardMaterial({
			color: 0x1a1a2e,
			roughness: 0.4,
			metalness: 0.3
		});

		const totalLanes = NEIGHBOR_LANES * 2 + 1;
		for (let i = 0; i < totalLanes; i++) {
			const laneX = (i - NEIGHBOR_LANES) * LANE_PITCH;

			// Ball return unit (the rounded housing near the approach)
			const baseGeo = new THREE.BoxGeometry(0.5, 0.35, 0.7);
			const base = new THREE.Mesh(baseGeo, returnMat);
			base.position.set(laneX, 0.17, 1.8);
			base.castShadow = true;
			this.group.add(base);

			// Hood/top of ball return
			const hoodGeo = new THREE.BoxGeometry(0.55, 0.08, 0.75);
			const hood = new THREE.Mesh(hoodGeo, hoodMat);
			hood.position.set(laneX, 0.38, 1.8);
			this.group.add(hood);

			// Ball cradle (semicircular trough) — simplified as a curved top
			const cradleGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.5, 12, 1, true, 0, Math.PI);
			const cradleMat = new THREE.MeshStandardMaterial({
				color: 0x111111,
				roughness: 0.2,
				metalness: 0.5,
				side: THREE.DoubleSide
			});
			const cradle = new THREE.Mesh(cradleGeo, cradleMat);
			cradle.rotation.z = Math.PI;
			cradle.rotation.y = Math.PI / 2;
			cradle.position.set(laneX, 0.42, 1.8);
			this.group.add(cradle);
		}
	}

	private createScoreScreens(): void {
		// Overhead score monitors above each lane
		const screenMat = new THREE.MeshStandardMaterial({
			color: 0x000011,
			emissive: 0x0033aa,
			emissiveIntensity: 0.4,
			roughness: 0.1,
			metalness: 0.8
		});
		const frameMat = new THREE.MeshStandardMaterial({
			color: 0x222222,
			roughness: 0.4,
			metalness: 0.5
		});

		const totalLanes = NEIGHBOR_LANES * 2 + 1;
		for (let i = 0; i < totalLanes; i++) {
			const laneX = (i - NEIGHBOR_LANES) * LANE_PITCH;

			// Screen
			const screenGeo = new THREE.BoxGeometry(0.9, 0.5, 0.04);
			const screen = new THREE.Mesh(screenGeo, screenMat);
			screen.position.set(laneX, 2.8, 0.5);
			screen.rotation.x = -0.15;
			this.group.add(screen);

			// Screen frame
			const frameGeo = new THREE.BoxGeometry(0.96, 0.56, 0.06);
			const frame = new THREE.Mesh(frameGeo, frameMat);
			frame.position.set(laneX, 2.8, 0.52);
			frame.rotation.x = -0.15;
			this.group.add(frame);

			// Mounting arm
			const armGeo = new THREE.BoxGeometry(0.04, 0.8, 0.04);
			const arm = new THREE.Mesh(armGeo, frameMat);
			arm.position.set(laneX, 3.3, 0.5);
			this.group.add(arm);
		}
	}

	dispose(): void {
		this.group.traverse((obj) => {
			if (obj instanceof THREE.Mesh) {
				obj.geometry.dispose();
				if (Array.isArray(obj.material)) {
					obj.material.forEach((m) => m.dispose());
				} else {
					obj.material.dispose();
				}
			}
		});
		this.group.parent?.remove(this.group);
	}
}
