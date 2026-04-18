<script>
	import '../lib/app.css';
	import { onMount } from 'svelte';
	import { engine } from 'animejs';
	import { fade, fly } from 'svelte/transition';
	import { page } from '$app/stores';

	onMount(() => {
		engine.timeUnit = 'ms';
	});

	let isOpen = $state(false);

	const links = [
		{ href: '/fixed', label: 'Fixed' },
		{ href: '/snap', label: 'Snap' },
		{ href: '/snap-x', label: 'Snap X' },
		{ href: '/snap-y', label: 'Snap Y' },
		{ href: '/container', label: 'Container' },
		{ href: '/container-scroll', label: 'Container Scroll' },
		{ href: '/transformed-container', label: 'Transformed' },
		{ href: '/snap-carousel', label: 'Snap Carousel' },
		{ href: '/bounded-flick', label: 'Bounded Flick' },
		{ href: '/infinite-flick', label: 'Object Target' },
		{ href: '/onsnap-callback-y', label: 'onSnap Callback Y' },
		{ href: '/onsnap-callback-x', label: 'onSnap Callback X' },
		{ href: '/grid-reorder', label: 'Grid Reorder' },
		{ href: '/grid-reorder-2', label: 'Grid Reorder 2' },
		{ href: '/array-container', label: 'Array Container' },
		{ href: '/dynamic-padding', label: 'Dynamic' },
		{ href: '/drawer', label: 'Drawer + Map Props' }
	];

	const activeLink = $derived(
		links.find((link) => $page.url.pathname === link.href) || { label: 'Home' }
	);
</script>

<div class="layout">
	<nav>
		<div class="nav-wrapper">
			<button
				class="menu-button"
				onclick={() => (isOpen = !isOpen)}
				onkeydown={(e) => e.key === 'Escape' && (isOpen = false)}
				aria-expanded={isOpen}
				aria-label="Toggle menu"
			>
				<span class="menu-icon">
					{#if isOpen}
						✕
					{:else}
						☰
					{/if}
				</span>
				<span class="menu-text">{activeLink.label}</span>
			</button>

			{#if isOpen}
				<div class="dropdown" transition:fly={{ y: -10, duration: 200 }}>
					{#each links as link}
						<a
							href={link.href}
							onclick={() => (isOpen = false)}
							class:active={$page.url.pathname === link.href}>{link.label}</a
						>
					{/each}
				</div>
			{/if}
		</div>
	</nav>
	<main id="draggables" class="grid">
		<slot />
	</main>
</div>

<style>
	.layout {
		display: flex;
		flex-direction: column;
		height: 100vh;
		overflow: hidden;
		background: var(--black, #000);
	}
	nav {
		padding: 0.75rem 1rem;
		background: rgba(0, 0, 0, 0);
		z-index: 9999;
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		backdrop-filter: blur(10px);
		border-bottom: 1px solid rgba(255, 255, 255, 0.1);
	}

	.nav-wrapper {
		position: absolute;
		display: inline-block;
	}

	.menu-button {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		background: transparent;
		border: 1px solid rgba(255, 255, 255, 0.2);
		color: #fff;
		padding: 0.5rem 1rem;
		border-radius: 6px;
		cursor: pointer;
		font-family: 'Input Mono', monospace;
		font-size: 0.9rem;
		transition: all 0.2s;
	}

	.menu-button:hover {
		background: rgba(255, 255, 255, 0.1);
		border-color: var(--yellow, #ffd166);
	}

	.menu-icon {
		font-size: 1.2rem;
		line-height: 1;
	}

	.dropdown {
		position: absolute;
		top: calc(100% + 0.5rem);
		left: 1rem;
		background: rgba(0, 0, 0, 0.95);
		border: 1px solid rgba(255, 255, 255, 0.1);
		border-radius: 8px;
		padding: 0.5rem;
		min-width: 200px;
		max-height: 70vh;
		overflow-y: auto;
		backdrop-filter: blur(10px);
		box-shadow: 0 10px 40px rgba(0, 0, 0, 0.5);
		z-index: 10000;
	}

	.dropdown a {
		display: block;
		color: #fff;
		text-decoration: none;
		font-family: 'Input Mono', monospace;
		font-size: 0.85rem;
		padding: 0.5rem 0.75rem;
		border-radius: 4px;
		transition: all 0.15s;
	}

	.dropdown a:hover {
		background: rgba(255, 255, 255, 0.1);
		color: var(--yellow, #ffd166);
	}

	.dropdown a.active {
		background: rgba(255, 209, 102, 0.15);
		color: var(--yellow, #ffd166);
		font-weight: 600;
	}

	main {
		margin-top: 3.5rem;
		flex: 1;
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
	}
</style>
