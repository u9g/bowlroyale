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

export class Lane {
	group: THREE.Group;

	constructor(scene: THREE.Scene) {
		this.group = new THREE.Group();

		this.createLaneFloor();
		this.createGutters();
		this.createFoulLine();
		this.createPinDeck();
		this.createBackWall();
		this.createLaneArrows();
		this.createSideRails();

		scene.add(this.group);
	}

	private createLaneFloor(): void {
		// Main lane surface
		const totalLength = LANE_LENGTH + APPROACH_LENGTH;
		const geo = new THREE.BoxGeometry(LANE_WIDTH, 0.05, totalLength);
		const mat = new THREE.MeshStandardMaterial({
			color: 0xdeb887,
			roughness: 0.3,
			metalness: 0.05
		});
		const mesh = new THREE.Mesh(geo, mat);
		mesh.position.set(0, -0.025, -(LANE_LENGTH / 2 - APPROACH_LENGTH / 2));
		mesh.receiveShadow = true;
		this.group.add(mesh);

		// Lane board lines (subtle planks)
		const boardCount = 39; // standard bowling lane has 39 boards
		const boardWidth = LANE_WIDTH / boardCount;
		for (let i = 0; i < boardCount; i++) {
			if (i % 5 !== 0) continue; // only draw every 5th line for subtlety
			const lineGeo = new THREE.BoxGeometry(0.003, 0.052, totalLength);
			const lineMat = new THREE.MeshStandardMaterial({
				color: 0xc89a58,
				roughness: 0.4
			});
			const line = new THREE.Mesh(lineGeo, lineMat);
			const x = -LANE_WIDTH / 2 + boardWidth * i;
			line.position.set(x, 0, -(LANE_LENGTH / 2 - APPROACH_LENGTH / 2));
			this.group.add(line);
		}
	}

	private createGutters(): void {
		const totalLength = LANE_LENGTH + APPROACH_LENGTH;
		const gutterMat = new THREE.MeshStandardMaterial({
			color: 0x8b7355,
			roughness: 0.5
		});

		for (const side of [-1, 1]) {
			// Gutter floor (recessed)
			const floorGeo = new THREE.BoxGeometry(GUTTER_WIDTH, 0.03, totalLength);
			const floor = new THREE.Mesh(floorGeo, gutterMat);
			floor.position.set(
				side * (LANE_WIDTH / 2 + GUTTER_WIDTH / 2),
				-GUTTER_DEPTH,
				-(LANE_LENGTH / 2 - APPROACH_LENGTH / 2)
			);
			floor.receiveShadow = true;
			this.group.add(floor);

			// Gutter inner wall (the edge between lane and gutter)
			const wallGeo = new THREE.BoxGeometry(0.02, GUTTER_DEPTH, totalLength);
			const wall = new THREE.Mesh(wallGeo, gutterMat);
			wall.position.set(
				side * (LANE_WIDTH / 2 + 0.01),
				-GUTTER_DEPTH / 2,
				-(LANE_LENGTH / 2 - APPROACH_LENGTH / 2)
			);
			this.group.add(wall);
		}
	}

	private createFoulLine(): void {
		const geo = new THREE.BoxGeometry(LANE_WIDTH + 0.02, 0.055, 0.03);
		const mat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.2 });
		const mesh = new THREE.Mesh(geo, mat);
		mesh.position.set(0, 0, 0);
		this.group.add(mesh);
	}

	private createPinDeck(): void {
		const geo = new THREE.BoxGeometry(LANE_WIDTH + GUTTER_WIDTH * 2, 0.05, PIN_DECK_LENGTH);
		const mat = new THREE.MeshStandardMaterial({
			color: 0xf5deb3,
			roughness: 0.25,
			metalness: 0.05
		});
		const mesh = new THREE.Mesh(geo, mat);
		mesh.position.set(0, -0.025, PIN_DECK_Z - PIN_DECK_LENGTH / 2);
		mesh.receiveShadow = true;
		this.group.add(mesh);
	}

	private createBackWall(): void {
		const geo = new THREE.BoxGeometry(LANE_WIDTH + GUTTER_WIDTH * 2 + 0.5, 1.5, 0.15);
		const mat = new THREE.MeshStandardMaterial({
			color: 0x333333,
			roughness: 0.8
		});
		const mesh = new THREE.Mesh(geo, mat);
		mesh.position.set(0, 0.5, PIN_DECK_Z - PIN_DECK_LENGTH - 0.075);
		this.group.add(mesh);
	}

	private createLaneArrows(): void {
		// 7 targeting arrows roughly 4.57m (15 feet) from foul line
		const arrowZ = -4.57;
		const arrowSpacing = LANE_WIDTH / 8;
		const arrowMat = new THREE.MeshStandardMaterial({
			color: 0x8b4513,
			roughness: 0.3
		});

		for (let i = 0; i < 7; i++) {
			const x = -LANE_WIDTH / 2 + arrowSpacing * (i + 1);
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

	private createSideRails(): void {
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
				side * (LANE_WIDTH / 2 + GUTTER_WIDTH + 0.025),
				0,
				-(LANE_LENGTH / 2 - APPROACH_LENGTH / 2)
			);
			this.group.add(rail);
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
