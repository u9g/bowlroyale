<script lang="ts">
	import { onMount } from 'svelte';
	import type { GameState } from '$lib/game/types';

	let canvas: HTMLCanvasElement;
	let engine: {
		restart: () => void;
		sceneManager: { handleResize: () => void };
		dispose: () => void;
	} | null = $state(null);

	let gameState: GameState = $state({
		phase: 'aiming',
		currentFrame: 0,
		currentRoll: 0,
		frames: [],
		scores: [],
		pinsDown: new Array(10).fill(false),
		message: ''
	});

	let finalScore = $derived(gameState.scores.filter((s): s is number => s !== null).at(-1) ?? 0);

	function handleRestart() {
		engine?.restart();
	}

	onMount(() => {
		let handleResize: (() => void) | null = null;

		import('$lib/game/GameEngine').then(({ GameEngine }) => {
			engine = new GameEngine(canvas, (newState: GameState) => {
				gameState = newState;
			});
			handleResize = () => engine?.sceneManager?.handleResize();
			window.addEventListener('resize', handleResize);
		});

		return () => {
			if (handleResize) window.removeEventListener('resize', handleResize);
			engine?.dispose();
		};
	});

	function rollDisplay(
		frame: { rolls: number[]; isStrike: boolean; isSpare: boolean },
		rollIndex: number,
		frameIndex: number
	): string {
		const roll = frame.rolls[rollIndex];
		if (roll === undefined) return '';

		if (frameIndex < 9) {
			if (rollIndex === 0 && roll === 10) return 'X';
			if (rollIndex === 1 && frame.rolls[0] + roll === 10) return '/';
		} else {
			// 10th frame
			if (roll === 10) return 'X';
			if (rollIndex === 1 && frame.rolls[0] !== 10 && frame.rolls[0] + roll === 10) return '/';
			if (rollIndex === 2 && frame.rolls[1] !== 10 && frame.rolls[1] + roll === 10) return '/';
		}

		return roll === 0 ? '-' : String(roll);
	}
</script>

<div class="relative h-screen w-screen overflow-hidden bg-black">
	<canvas bind:this={canvas} class="block h-full w-full touch-none"></canvas>

	<!-- Scoreboard -->
	<div class="pointer-events-none absolute top-0 right-0 left-0 p-3">
		<div class="mx-auto max-w-2xl rounded-lg bg-black/60 p-2 backdrop-blur-sm">
			<div class="flex text-white">
				{#each Array(10) as _frame, i (i)}
					<div
						class="flex-1 border-r border-white/20 text-center last:border-r-0 {i ===
							gameState.currentFrame && gameState.phase !== 'game-over'
							? 'bg-yellow-500/20'
							: ''}"
					>
						<div class="text-[10px] text-white/50">{i + 1}</div>
						<div class="flex justify-end gap-px px-0.5 text-xs">
							{#each gameState.frames[i]?.rolls ?? [] as _roll, r (r)}
								<span class="inline-block w-4 rounded bg-white/10 text-center text-[11px]">
									{rollDisplay(gameState.frames[i], r, i)}
								</span>
							{/each}
						</div>
						<div class="text-sm leading-6 font-bold">
							{gameState.scores[i] ?? ''}
						</div>
					</div>
				{/each}
			</div>
		</div>
	</div>

	<!-- Message overlay -->
	{#if gameState.phase === 'scoring' && gameState.message}
		<div class="absolute inset-0 flex items-center justify-center">
			<div class="rounded-xl bg-black/70 px-8 py-5 text-center backdrop-blur-sm">
				<div class="text-4xl font-bold text-white">{gameState.message}</div>
			</div>
		</div>
	{/if}

	<!-- Game over overlay -->
	{#if gameState.phase === 'game-over'}
		<div class="absolute inset-0 flex items-center justify-center">
			<div class="rounded-xl bg-black/80 px-10 py-8 text-center backdrop-blur-sm">
				<div class="text-4xl font-bold text-white">Game Over!</div>
				<div class="mt-2 text-3xl text-yellow-400">Score: {finalScore}</div>
				<button
					onclick={handleRestart}
					class="pointer-events-auto mt-5 cursor-pointer rounded-lg bg-yellow-500 px-8 py-3 text-lg font-bold text-black transition hover:bg-yellow-400"
				>
					Play Again
				</button>
			</div>
		</div>
	{/if}

	<!-- Aiming hint -->
	{#if gameState.phase === 'aiming'}
		<div class="absolute right-0 bottom-8 left-0 text-center">
			<p class="animate-pulse text-lg text-white/50">Swipe up to bowl</p>
		</div>
	{/if}
</div>
