import * as THREE from 'three';
import type { GamePhase } from './types';
import {
	CAM_AIMING_POS,
	CAM_AIMING_LOOK,
	CAM_FOLLOW_OFFSET,
	CAM_IMPACT_POS,
	CAM_IMPACT_LOOK,
	CAM_LERP_SPEED,
	PIN_DECK_Z
} from './constants';

export class CameraController {
	private camera: THREE.PerspectiveCamera;
	private targetPosition: THREE.Vector3;
	private targetLookAt: THREE.Vector3;
	private currentLookAt: THREE.Vector3;
	private phase: GamePhase = 'aiming';

	constructor(camera: THREE.PerspectiveCamera) {
		this.camera = camera;
		this.targetPosition = new THREE.Vector3(CAM_AIMING_POS.x, CAM_AIMING_POS.y, CAM_AIMING_POS.z);
		this.targetLookAt = new THREE.Vector3(CAM_AIMING_LOOK.x, CAM_AIMING_LOOK.y, CAM_AIMING_LOOK.z);
		this.currentLookAt = this.targetLookAt.clone();

		this.camera.position.copy(this.targetPosition);
		this.camera.lookAt(this.currentLookAt);
	}

	setPhase(phase: GamePhase): void {
		this.phase = phase;

		switch (phase) {
			case 'aiming':
			case 'reset':
				this.targetPosition.set(CAM_AIMING_POS.x, CAM_AIMING_POS.y, CAM_AIMING_POS.z);
				this.targetLookAt.set(CAM_AIMING_LOOK.x, CAM_AIMING_LOOK.y, CAM_AIMING_LOOK.z);
				break;
			case 'settling':
			case 'scoring':
				this.targetPosition.set(CAM_IMPACT_POS.x, CAM_IMPACT_POS.y, CAM_IMPACT_POS.z);
				this.targetLookAt.set(CAM_IMPACT_LOOK.x, CAM_IMPACT_LOOK.y, CAM_IMPACT_LOOK.z);
				break;
			// 'rolling' is handled dynamically in update()
		}
	}

	update(ballPosition?: THREE.Vector3): void {
		if (this.phase === 'rolling' && ballPosition) {
			// Stay close behind and slightly above the ball
			this.targetPosition.set(
				ballPosition.x * 0.5 + CAM_FOLLOW_OFFSET.x,
				CAM_FOLLOW_OFFSET.y,
				Math.max(ballPosition.z + CAM_FOLLOW_OFFSET.z, PIN_DECK_Z + 2.5)
			);
			this.targetLookAt.set(ballPosition.x * 0.8, 0.05, Math.max(ballPosition.z - 3, PIN_DECK_Z));
		}

		// Smooth lerp toward targets — faster during rolling for responsiveness
		const lerpSpeed = this.phase === 'rolling' ? CAM_LERP_SPEED * 2 : CAM_LERP_SPEED;
		this.camera.position.lerp(this.targetPosition, lerpSpeed);
		this.currentLookAt.lerp(this.targetLookAt, lerpSpeed);
		this.camera.lookAt(this.currentLookAt);
	}
}
