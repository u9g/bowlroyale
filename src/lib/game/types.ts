export type GamePhase = 'aiming' | 'rolling' | 'settling' | 'scoring' | 'reset' | 'game-over';

export interface LaunchParams {
	speed: number;
	direction: { x: number; y: number; z: number };
	spin: { x: number; y: number; z: number };
	startX: number;
}

export interface SwipeData {
	startX: number;
	startY: number;
	endX: number;
	endY: number;
	startTime: number;
	endTime: number;
	midpoints: Array<{ x: number; y: number; t: number }>;
}

export interface FrameResult {
	rolls: number[];
	isStrike: boolean;
	isSpare: boolean;
}

export interface GameState {
	phase: GamePhase;
	currentFrame: number;
	currentRoll: number;
	frames: FrameResult[];
	scores: (number | null)[];
	pinsDown: boolean[];
	message: string;
}
