// Lane dimensions (meters) — tuned for cannon-es physics (real lane is 18.29m)
export const LANE_LENGTH = 8;
export const LANE_WIDTH = 1.06;
export const GUTTER_WIDTH = 0.24;
export const GUTTER_DEPTH = 0.1;
export const APPROACH_LENGTH = 2;
export const PIN_DECK_LENGTH = 1.5;

// Pin dimensions
export const PIN_HEIGHT = 0.38;
export const PIN_RADIUS_BASE = 0.057;
export const PIN_MASS = 1.0;
export const PIN_SPACING = 0.2;

// Ball
export const BALL_RADIUS = 0.109;
export const BALL_MASS = 6.35;

// Pin triangle positions (relative to headpin)
const S = PIN_SPACING;
const R = S * Math.sin(Math.PI / 3);
export const PIN_POSITIONS: Array<{ x: number; z: number }> = [
	{ x: 0, z: 0 },
	{ x: -S / 2, z: R },
	{ x: S / 2, z: R },
	{ x: -S, z: 2 * R },
	{ x: 0, z: 2 * R },
	{ x: S, z: 2 * R },
	{ x: -1.5 * S, z: 3 * R },
	{ x: -0.5 * S, z: 3 * R },
	{ x: 0.5 * S, z: 3 * R },
	{ x: 1.5 * S, z: 3 * R }
];

// Pin deck center Z (distance from ball start)
export const PIN_DECK_Z = -LANE_LENGTH;

// Physics
export const GRAVITY = -9.82;
export const LANE_FRICTION = 0.002;
export const PIN_FRICTION = 0.2;
export const BALL_RESTITUTION = 0.1;
export const PIN_RESTITUTION = 0.8;
export const BALL_LINEAR_DAMPING = 0;
export const BALL_ANGULAR_DAMPING = 0;

// Swipe mapping
export const MIN_BALL_SPEED = 7;
export const MAX_BALL_SPEED = 15;
export const MAX_SPIN = 15;
export const SWIPE_SPEED_SCALE = 12;
export const SWIPE_LATERAL_SCALE = 0.5;
export const SWIPE_SPIN_SCALE = 10;

// Camera — close to ball height, right at the foul line
export const CAM_AIMING_POS = { x: 0.15, y: 0.35, z: 0.6 };
export const CAM_AIMING_LOOK = { x: 0, y: 0.05, z: -4 };
export const CAM_FOLLOW_OFFSET = { x: 0, y: 0.3, z: 0.8 };
export const CAM_IMPACT_POS = { x: 0, y: 1.2, z: PIN_DECK_Z + 3 };
export const CAM_IMPACT_LOOK = { x: 0, y: 0.1, z: PIN_DECK_Z };
export const CAM_LERP_SPEED = 0.05;

// Settling
export const SETTLE_TIMEOUT_MS = 4000;
export const SETTLE_VELOCITY_THRESHOLD = 0.1;
export const PIN_FALLEN_ANGLE = 0.5;

// Ball start position
export const BALL_START_Y = BALL_RADIUS;
export const BALL_START_Z = 2;
