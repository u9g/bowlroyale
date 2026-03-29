import type { FrameResult } from './types';

export function createEmptyFrames(): FrameResult[] {
	return Array.from({ length: 10 }, () => ({
		rolls: [],
		isStrike: false,
		isSpare: false
	}));
}

export function calculateScores(frames: FrameResult[]): (number | null)[] {
	const scores: (number | null)[] = [];
	// Flatten all rolls for bonus lookups
	const allRolls: number[] = [];
	const rollFrameMap: number[] = []; // which frame each roll belongs to

	for (let f = 0; f < frames.length; f++) {
		for (const roll of frames[f].rolls) {
			allRolls.push(roll);
			rollFrameMap.push(f);
		}
	}

	let rollIndex = 0;
	let cumulative = 0;

	for (let f = 0; f < 10; f++) {
		const frame = frames[f];
		if (!frame || frame.rolls.length === 0) {
			scores.push(null);
			continue;
		}

		if (f < 9) {
			if (frame.isStrike) {
				const b1 = allRolls[rollIndex + 1];
				const b2 = allRolls[rollIndex + 2];
				if (b1 !== undefined && b2 !== undefined) {
					cumulative += 10 + b1 + b2;
					scores.push(cumulative);
				} else {
					scores.push(null);
				}
				rollIndex += 1;
			} else if (frame.isSpare) {
				const b1 = allRolls[rollIndex + 2];
				if (b1 !== undefined) {
					cumulative += 10 + b1;
					scores.push(cumulative);
				} else {
					scores.push(null);
				}
				rollIndex += 2;
			} else if (frame.rolls.length >= 2) {
				cumulative += frame.rolls[0] + frame.rolls[1];
				scores.push(cumulative);
				rollIndex += 2;
			} else {
				scores.push(null);
				rollIndex += frame.rolls.length;
			}
		} else {
			// 10th frame: simple sum, need all rolls
			const neededRolls = frame.isStrike || frame.isSpare ? 3 : 2;
			if (frame.rolls.length >= neededRolls) {
				cumulative += frame.rolls.reduce((a, b) => a + b, 0);
				scores.push(cumulative);
			} else {
				scores.push(null);
			}
			rollIndex += frame.rolls.length;
		}
	}

	return scores;
}

export function isGameOver(frames: FrameResult[]): boolean {
	if (frames.length < 10) return false;
	const tenth = frames[9];
	if (!tenth || tenth.rolls.length === 0) return false;
	if (tenth.isStrike || tenth.isSpare) return tenth.rolls.length >= 3;
	return tenth.rolls.length >= 2;
}

export function rollsRemainingInFrame(frame: FrameResult, frameIndex: number): number {
	if (frameIndex < 9) {
		if (frame.rolls.length === 0) return 2;
		if (frame.isStrike) return 0;
		if (frame.rolls.length === 1) return 1;
		return 0;
	}
	// 10th frame
	if (frame.rolls.length === 0) return 3;
	if (frame.rolls.length === 1) return frame.isStrike ? 2 : 1;
	if (frame.rolls.length === 2) return frame.isStrike || frame.isSpare ? 1 : 0;
	return 0;
}
