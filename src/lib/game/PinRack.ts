import type * as THREE from 'three';
import { Pin } from './Pin';
import type { PhysicsWorld } from './PhysicsWorld';
import { PIN_POSITIONS, SETTLE_VELOCITY_THRESHOLD } from './constants';

export class PinRack {
	pins: Pin[];

	constructor(scene: THREE.Scene, physicsWorld: PhysicsWorld) {
		this.pins = PIN_POSITIONS.map((pos, i) => new Pin(i, pos, scene, physicsWorld));
	}

	update(): void {
		for (const pin of this.pins) {
			pin.update();
		}
	}

	getFallenPins(): boolean[] {
		return this.pins.map((p) => p.isFallen());
	}

	countNewlyFallen(previousState: boolean[]): number {
		const current = this.getFallenPins();
		return current.filter((fallen, i) => fallen && !previousState[i]).length;
	}

	areSettled(): boolean {
		return this.pins.every((p) => {
			if (!p.mesh.visible) return true; // removed pins are settled
			const v = p.body.velocity.length();
			const av = p.body.angularVelocity.length();
			return v < SETTLE_VELOCITY_THRESHOLD && av < SETTLE_VELOCITY_THRESHOLD;
		});
	}

	/** Get the subset of pins that are currently fallen */
	getFallenPinObjects(): Pin[] {
		return this.pins.filter((p) => p.mesh.visible && p.isFallen());
	}

	clearFallenPins(): void {
		for (const pin of this.pins) {
			if (pin.isFallen()) {
				pin.removeFromWorld();
			}
		}
	}

	fullReset(): void {
		for (const pin of this.pins) {
			pin.addToWorld();
			pin.reset();
		}
	}

	/** Prepare all pins for lowering animation (visible mesh, no physics) */
	prepareForLowering(): void {
		for (const pin of this.pins) {
			pin.prepareForLowering();
		}
	}

	/** Finalize all pins after lowering animation (physics bodies placed) */
	finalizeLowering(): void {
		for (const pin of this.pins) {
			pin.finalizeLowering();
		}
	}

	dispose(): void {
		for (const pin of this.pins) {
			pin.dispose();
		}
	}
}
