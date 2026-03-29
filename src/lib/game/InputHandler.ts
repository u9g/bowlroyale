import type { LaunchParams, SwipeData } from './types';
import {
	MIN_BALL_SPEED,
	MAX_BALL_SPEED,
	MAX_SPIN,
	LANE_WIDTH,
	SWIPE_SPEED_SCALE,
	SWIPE_LATERAL_SCALE,
	SWIPE_SPIN_SCALE
} from './constants';

export class InputHandler {
	private canvas: HTMLCanvasElement;
	private tracking = false;
	private swipeData: SwipeData | null = null;
	private enabled = false;
	private onLaunch: ((params: LaunchParams) => void) | null = null;

	// Bound handlers for cleanup
	private handleMouseDown: (e: MouseEvent) => void;
	private handleMouseMove: (e: MouseEvent) => void;
	private handleMouseUp: (e: MouseEvent) => void;
	private handleTouchStart: (e: TouchEvent) => void;
	private handleTouchMove: (e: TouchEvent) => void;
	private handleTouchEnd: (e: TouchEvent) => void;

	constructor(canvas: HTMLCanvasElement) {
		this.canvas = canvas;

		this.handleMouseDown = (e) => this.startSwipe(e.clientX, e.clientY);
		this.handleMouseMove = (e) => this.trackSwipe(e.clientX, e.clientY);
		this.handleMouseUp = (e) => this.endSwipe(e.clientX, e.clientY);
		this.handleTouchStart = (e) => {
			e.preventDefault();
			const t = e.touches[0];
			this.startSwipe(t.clientX, t.clientY);
		};
		this.handleTouchMove = (e) => {
			e.preventDefault();
			const t = e.touches[0];
			this.trackSwipe(t.clientX, t.clientY);
		};
		this.handleTouchEnd = (e) => {
			e.preventDefault();
			const t = e.changedTouches[0];
			this.endSwipe(t.clientX, t.clientY);
		};

		canvas.addEventListener('mousedown', this.handleMouseDown);
		canvas.addEventListener('mousemove', this.handleMouseMove);
		canvas.addEventListener('mouseup', this.handleMouseUp);
		canvas.addEventListener('touchstart', this.handleTouchStart, { passive: false });
		canvas.addEventListener('touchmove', this.handleTouchMove, { passive: false });
		canvas.addEventListener('touchend', this.handleTouchEnd, { passive: false });
	}

	setLaunchCallback(cb: (params: LaunchParams) => void): void {
		this.onLaunch = cb;
	}

	enable(): void {
		this.enabled = true;
	}

	disable(): void {
		this.enabled = false;
		this.tracking = false;
		this.swipeData = null;
	}

	private startSwipe(clientX: number, clientY: number): void {
		if (!this.enabled) return;
		this.tracking = true;
		this.swipeData = {
			startX: clientX,
			startY: clientY,
			endX: clientX,
			endY: clientY,
			startTime: performance.now(),
			endTime: 0,
			midpoints: []
		};
	}

	private trackSwipe(clientX: number, clientY: number): void {
		if (!this.tracking || !this.swipeData) return;
		this.swipeData.midpoints.push({
			x: clientX,
			y: clientY,
			t: performance.now()
		});
	}

	private endSwipe(clientX: number, clientY: number): void {
		if (!this.tracking || !this.swipeData) return;
		this.tracking = false;

		this.swipeData.endX = clientX;
		this.swipeData.endY = clientY;
		this.swipeData.endTime = performance.now();

		const params = this.computeLaunchParams(this.swipeData);
		if (params) {
			this.onLaunch?.(params);
		}
		this.swipeData = null;
	}

	private computeLaunchParams(swipe: SwipeData): LaunchParams | null {
		const rect = this.canvas.getBoundingClientRect();
		const canvasW = rect.width;
		const canvasH = rect.height;

		// Normalized deltas
		const dx = (swipe.endX - swipe.startX) / canvasW;
		const dy = (swipe.startY - swipe.endY) / canvasH; // positive = upward
		const duration = (swipe.endTime - swipe.startTime) / 1000; // seconds

		// Must swipe upward with some minimum distance
		if (dy < 0.05 || duration < 0.02) return null;

		// Speed from swipe velocity
		const swipeSpeed = dy / duration;
		const speed = Math.max(
			MIN_BALL_SPEED,
			Math.min(MAX_BALL_SPEED, swipeSpeed * SWIPE_SPEED_SCALE)
		);

		// Direction: mostly forward (negative Z) with lateral component
		const lateralComponent = dx * SWIPE_LATERAL_SCALE;
		const dirLength = Math.sqrt(lateralComponent * lateralComponent + 1);
		const direction = {
			x: lateralComponent / dirLength,
			y: 0,
			z: -1 / dirLength
		};

		// Spin: detect curvature from midpoints
		const curvature = this.computeCurvature(swipe);
		const spin = {
			x: speed * 0.5, // some topspin proportional to speed
			y: clamp(curvature * SWIPE_SPIN_SCALE, -MAX_SPIN, MAX_SPIN),
			z: 0
		};

		// Start X position: map swipe start horizontal position to lane width
		const normalizedStartX = (swipe.startX - rect.left) / canvasW;
		const startX = (normalizedStartX - 0.5) * LANE_WIDTH * 0.8;

		return { speed, direction, spin, startX };
	}

	private computeCurvature(swipe: SwipeData): number {
		if (swipe.midpoints.length < 3) return 0;

		// Compute average lateral deviation from the straight line between start and end
		const sx = swipe.startX;
		const sy = swipe.startY;
		const ex = swipe.endX;
		const ey = swipe.endY;
		const lineLen = Math.sqrt((ex - sx) ** 2 + (ey - sy) ** 2);
		if (lineLen < 10) return 0;

		let totalDeviation = 0;
		for (const pt of swipe.midpoints) {
			// Signed distance from point to line
			const deviation = ((ey - sy) * pt.x - (ex - sx) * pt.y + ex * sy - ey * sx) / lineLen;
			totalDeviation += deviation;
		}

		const avgDeviation = totalDeviation / swipe.midpoints.length;
		// Normalize by canvas width
		const rect = this.canvas.getBoundingClientRect();
		return avgDeviation / rect.width;
	}

	dispose(): void {
		this.canvas.removeEventListener('mousedown', this.handleMouseDown);
		this.canvas.removeEventListener('mousemove', this.handleMouseMove);
		this.canvas.removeEventListener('mouseup', this.handleMouseUp);
		this.canvas.removeEventListener('touchstart', this.handleTouchStart);
		this.canvas.removeEventListener('touchmove', this.handleTouchMove);
		this.canvas.removeEventListener('touchend', this.handleTouchEnd);
	}
}

function clamp(value: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, value));
}
