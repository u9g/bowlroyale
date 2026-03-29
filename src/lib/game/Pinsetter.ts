import * as THREE from 'three';
import type { Pin } from './Pin';
import { LANE_WIDTH, GUTTER_WIDTH, PIN_DECK_Z, PIN_DECK_LENGTH, PIN_HEIGHT } from './constants';

type PinsetterPhase = 'idle' | 'sweeping' | 'lowering';

const SWEEP_DURATION = 600; // ms
const LOWER_DURATION = 800; // ms
const BAR_REST_Y = 1.2;
const BAR_SWEEP_Y = 0.15;
const SWEEP_Z_START = PIN_DECK_Z + 0.3;
const SWEEP_Z_END = PIN_DECK_Z - PIN_DECK_LENGTH;
const LOWER_START_Y = 1.2;

export class Pinsetter {
	private group: THREE.Group;
	private sweepBar: THREE.Mesh;
	private phase: PinsetterPhase = 'idle';
	private timer = 0;
	private onComplete: (() => void) | null = null;
	private fallenPins: Pin[] = [];
	private loweringPins: Pin[] = [];

	constructor(scene: THREE.Scene) {
		this.group = new THREE.Group();

		// Sweep bar: dark metal bar spanning the lane width
		const barWidth = LANE_WIDTH + GUTTER_WIDTH * 2;
		const barGeo = new THREE.BoxGeometry(barWidth, 0.35, 0.04);
		const barMat = new THREE.MeshStandardMaterial({
			color: 0x222222,
			roughness: 0.4,
			metalness: 0.6
		});
		this.sweepBar = new THREE.Mesh(barGeo, barMat);
		this.sweepBar.castShadow = true;
		this.sweepBar.visible = false;
		this.group.add(this.sweepBar);

		scene.add(this.group);
	}

	startSweep(fallenPins: Pin[], onComplete: () => void): void {
		this.phase = 'sweeping';
		this.timer = 0;
		this.onComplete = onComplete;
		this.fallenPins = fallenPins;
		this.sweepBar.visible = true;
		this.sweepBar.position.set(0, BAR_REST_Y, SWEEP_Z_START);
	}

	startLowering(pins: Pin[], onComplete: () => void): void {
		this.phase = 'lowering';
		this.timer = 0;
		this.onComplete = onComplete;
		this.loweringPins = pins;

		// Position pins above the deck
		for (const pin of pins) {
			pin.prepareForLowering();
			pin.setVisualPosition(LOWER_START_Y);
		}
	}

	update(dt: number): void {
		if (this.phase === 'idle') return;

		this.timer += dt * 1000;

		if (this.phase === 'sweeping') {
			this.updateSweep();
		} else if (this.phase === 'lowering') {
			this.updateLowering();
		}
	}

	private updateSweep(): void {
		const t = Math.min(this.timer / SWEEP_DURATION, 1);

		if (t < 0.15) {
			// Descend
			const p = t / 0.15;
			this.sweepBar.position.y = BAR_REST_Y + (BAR_SWEEP_Y - BAR_REST_Y) * p;
			this.sweepBar.position.z = SWEEP_Z_START;
		} else if (t < 0.75) {
			// Sweep forward (towards back wall)
			const p = (t - 0.15) / 0.6;
			this.sweepBar.position.y = BAR_SWEEP_Y;
			this.sweepBar.position.z = SWEEP_Z_START + (SWEEP_Z_END - SWEEP_Z_START) * p;

			// Push fallen pin meshes along with the bar
			for (const pin of this.fallenPins) {
				if (pin.mesh.visible && pin.mesh.position.z > this.sweepBar.position.z - 0.05) {
					pin.mesh.position.z = this.sweepBar.position.z - 0.05;
				}
			}
		} else {
			// Ascend
			const p = (t - 0.75) / 0.25;
			this.sweepBar.position.y = BAR_SWEEP_Y + (BAR_REST_Y - BAR_SWEEP_Y) * p;
			this.sweepBar.position.z = SWEEP_Z_END;
		}

		if (t >= 1) {
			this.sweepBar.visible = false;
			this.fallenPins = [];
			this.finish();
		}
	}

	private updateLowering(): void {
		const t = Math.min(this.timer / LOWER_DURATION, 1);
		// Ease-out curve for smooth deceleration
		const eased = 1 - (1 - t) * (1 - t);
		const y = LOWER_START_Y + (PIN_HEIGHT / 2 - LOWER_START_Y) * eased;

		for (const pin of this.loweringPins) {
			pin.setVisualPosition(y);
		}

		if (t >= 1) {
			// Finalize: add physics bodies at rest positions
			for (const pin of this.loweringPins) {
				pin.finalizeLowering();
			}
			this.loweringPins = [];
			this.finish();
		}
	}

	private finish(): void {
		this.phase = 'idle';
		this.timer = 0;
		const cb = this.onComplete;
		this.onComplete = null;
		cb?.();
	}

	isAnimating(): boolean {
		return this.phase !== 'idle';
	}

	dispose(): void {
		this.sweepBar.geometry.dispose();
		(this.sweepBar.material as THREE.Material).dispose();
		this.group.parent?.remove(this.group);
	}
}
