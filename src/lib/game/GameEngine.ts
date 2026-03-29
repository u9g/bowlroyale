import * as THREE from 'three';
import { SceneManager } from './SceneManager';
import { PhysicsWorld } from './PhysicsWorld';
import { Ball } from './Ball';
import { PinRack } from './PinRack';
import { Lane } from './Lane';
import { InputHandler } from './InputHandler';
import { CameraController } from './CameraController';
import { Pinsetter } from './Pinsetter';
import { createEmptyFrames, calculateScores, isGameOver, rollsRemainingInFrame } from './Scoring';
import type { GameState, GamePhase, LaunchParams } from './types';
import { SETTLE_TIMEOUT_MS } from './constants';

export class GameEngine {
	sceneManager: SceneManager;
	private physicsWorld: PhysicsWorld;
	private ball: Ball;
	private pinRack: PinRack;
	private lane: Lane;
	private input: InputHandler;
	private cameraController: CameraController;
	private pinsetter: Pinsetter;
	private clock: THREE.Clock;

	private state: GameState;
	private onStateChange: (state: GameState) => void;

	private animationFrameId = 0;
	private settleTimer = 0;
	private previousPinsDown: boolean[] = new Array(10).fill(false);
	private scoringPauseTimer = 0;
	private scoringPauseDuration = 1500; // ms to show scoring result
	private pinsetterReady = false;

	constructor(canvas: HTMLCanvasElement, onStateChange: (state: GameState) => void) {
		this.onStateChange = onStateChange;
		this.clock = new THREE.Clock();

		// Initialize systems
		this.sceneManager = new SceneManager(canvas);
		this.physicsWorld = new PhysicsWorld();
		this.lane = new Lane(this.sceneManager.scene);
		this.pinRack = new PinRack(this.sceneManager.scene, this.physicsWorld);
		this.ball = new Ball(this.sceneManager.scene, this.physicsWorld);
		this.input = new InputHandler(canvas);
		this.cameraController = new CameraController(this.sceneManager.camera);
		this.pinsetter = new Pinsetter(this.sceneManager.scene);

		// Wire input
		this.input.setLaunchCallback((params) => this.handleLaunch(params));

		// Initialize state
		this.state = {
			phase: 'aiming',
			currentFrame: 0,
			currentRoll: 0,
			frames: createEmptyFrames(),
			scores: new Array(10).fill(null),
			pinsDown: new Array(10).fill(false),
			message: 'Swipe up to bowl!'
		};

		this.input.enable();
		this.emitState();

		// Start game loop
		this.gameLoop();
	}

	private gameLoop = (): void => {
		this.animationFrameId = requestAnimationFrame(this.gameLoop);
		const dt = this.clock.getDelta();

		switch (this.state.phase) {
			case 'aiming':
				// Waiting for player input, just render
				this.cameraController.update();
				break;

			case 'rolling':
				this.physicsWorld.step(dt);
				this.ball.update();
				this.pinRack.update();
				this.cameraController.update(this.ball.mesh.position);

				if (this.ball.isPastPins() || this.ball.isStopped() || this.ball.isInGutter()) {
					this.transitionTo('settling');
				}
				break;

			case 'settling':
				this.physicsWorld.step(dt);
				this.ball.update();
				this.pinRack.update();
				this.cameraController.update();
				this.settleTimer += dt * 1000;

				if (this.pinRack.areSettled() || this.settleTimer > SETTLE_TIMEOUT_MS) {
					this.processScore();
					this.transitionTo('scoring');
				}
				break;

			case 'scoring':
				this.cameraController.update();
				this.scoringPauseTimer += dt * 1000;
				if (this.scoringPauseTimer > this.scoringPauseDuration) {
					if (isGameOver(this.state.frames)) {
						this.transitionTo('game-over');
					} else {
						this.transitionTo('reset');
					}
				}
				break;

			case 'reset':
				this.cameraController.update();
				this.pinsetter.update(dt);
				if (this.pinsetterReady && !this.pinsetter.isAnimating()) {
					this.resetForNextRoll();
					this.transitionTo('aiming');
				}
				break;

			case 'game-over':
				this.cameraController.update();
				break;
		}

		this.sceneManager.render();
	};

	private handleLaunch(params: LaunchParams): void {
		if (this.state.phase !== 'aiming') return;
		this.input.disable();
		this.ball.launch(params);
		this.transitionTo('rolling');
	}

	private transitionTo(phase: GamePhase): void {
		this.state.phase = phase;
		this.cameraController.setPhase(phase);

		switch (phase) {
			case 'aiming':
				this.state.message = 'Swipe up to bowl!';
				this.input.enable();
				break;
			case 'rolling':
				this.state.message = '';
				break;
			case 'settling':
				this.settleTimer = 0;
				break;
			case 'scoring':
				this.scoringPauseTimer = 0;
				break;
			case 'reset':
				this.pinsetterReady = false;
				this.startPinsetterSequence();
				break;
			case 'game-over': {
				const finalScore = this.state.scores.filter((s): s is number => s !== null).at(-1) ?? 0;
				this.state.message = `Game Over! Score: ${finalScore}`;
				break;
			}
		}

		this.emitState();
	}

	private startPinsetterSequence(): void {
		const frame = this.state.frames[this.state.currentFrame];
		const remaining = rollsRemainingInFrame(frame, this.state.currentFrame);
		const isNewFrame = remaining <= 0;
		const isAllDown = this.previousPinsDown.every(Boolean);
		const needsFullReset = isNewFrame || (this.state.currentFrame === 9 && isAllDown);

		// Get fallen pins before the sweep
		const fallenPins = this.pinRack.getFallenPinObjects();

		// Step 1: Sweep bar pushes fallen pins away
		this.pinsetter.startSweep(fallenPins, () => {
			// Step 2: Remove fallen pin physics bodies
			this.pinRack.clearFallenPins();

			if (needsFullReset) {
				// Step 3a: Full reset — prepare pins for lowering animation
				this.pinRack.prepareForLowering();
				this.pinsetter.startLowering(this.pinRack.pins, () => {
					// Step 4: Lowering complete — mark ready
					this.pinsetterReady = true;
				});
			} else {
				// Step 3b: Second roll — no lowering needed, just mark ready
				this.pinsetterReady = true;
			}
		});
	}

	private processScore(): void {
		const fallenNow = this.pinRack.getFallenPins();
		const pinsKnockedThisRoll = fallenNow.filter((f, i) => f && !this.previousPinsDown[i]).length;

		const frame = this.state.frames[this.state.currentFrame];
		frame.rolls.push(pinsKnockedThisRoll);

		const totalDown = fallenNow.filter(Boolean).length;

		if (this.state.currentFrame < 9) {
			// Normal frames
			if (this.state.currentRoll === 0 && pinsKnockedThisRoll === 10) {
				frame.isStrike = true;
				this.state.message = 'Strike! 🎳';
			} else if (this.state.currentRoll === 1 && totalDown === 10) {
				frame.isSpare = true;
				this.state.message = 'Spare! /';
			} else if (pinsKnockedThisRoll === 0) {
				this.state.message = 'Gutter Ball!';
			} else {
				this.state.message = `Knocked down ${pinsKnockedThisRoll}`;
			}
		} else {
			// 10th frame
			if (pinsKnockedThisRoll === 10) {
				frame.isStrike = true;
				this.state.message = 'Strike! 🎳';
			} else if (totalDown === 10 && this.state.currentRoll > 0) {
				frame.isSpare = true;
				this.state.message = 'Spare! /';
			} else if (pinsKnockedThisRoll === 0) {
				this.state.message = 'Gutter Ball!';
			} else {
				this.state.message = `Knocked down ${pinsKnockedThisRoll}`;
			}
		}

		this.state.scores = calculateScores(this.state.frames);
		this.state.pinsDown = fallenNow;
		this.previousPinsDown = [...fallenNow];
		this.emitState();
	}

	private resetForNextRoll(): void {
		const frame = this.state.frames[this.state.currentFrame];
		const remaining = rollsRemainingInFrame(frame, this.state.currentFrame);

		if (remaining > 0) {
			this.state.currentRoll++;

			// 10th frame: full reset after strike or spare
			if (this.state.currentFrame === 9) {
				const allDown = this.previousPinsDown.every(Boolean);
				if (allDown) {
					// Pins were already reset by pinsetter animation
					this.previousPinsDown = new Array(10).fill(false);
					this.state.pinsDown = new Array(10).fill(false);
				}
				// If not all down, fallen were already cleared by pinsetter sweep
			}
			// For normal frames, fallen were already cleared by pinsetter sweep
		} else {
			// Next frame — pins were already reset by pinsetter animation
			this.state.currentFrame++;
			this.state.currentRoll = 0;
			this.previousPinsDown = new Array(10).fill(false);
			this.state.pinsDown = new Array(10).fill(false);
		}

		this.ball.reset();
		this.emitState();
	}

	private emitState(): void {
		this.onStateChange({
			...this.state,
			frames: [...this.state.frames],
			scores: [...this.state.scores]
		});
	}

	restart(): void {
		this.state = {
			phase: 'aiming',
			currentFrame: 0,
			currentRoll: 0,
			frames: createEmptyFrames(),
			scores: new Array(10).fill(null),
			pinsDown: new Array(10).fill(false),
			message: 'Swipe up to bowl!'
		};
		this.previousPinsDown = new Array(10).fill(false);
		this.pinRack.fullReset();
		this.ball.reset();
		this.cameraController.setPhase('aiming');
		this.input.enable();
		this.emitState();
	}

	dispose(): void {
		cancelAnimationFrame(this.animationFrameId);
		this.input.dispose();
		this.ball.dispose();
		this.pinRack.dispose();
		this.pinsetter.dispose();
		this.lane.dispose();
		this.physicsWorld.dispose();
		this.sceneManager.dispose();
	}
}
