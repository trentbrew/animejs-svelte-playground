<script>
  import { onMount } from 'svelte';
  import { animate } from 'animejs';

  let welcomeEl;

  onMount(() => {
    animate(welcomeEl, {
      opacity: [0, 1],
      translateY: [20, 0],
      duration: 1000,
      ease: 'outExpo'
    });
  });
</script>

<div class="welcome" bind:this={welcomeEl}>
  <h1>Anime.js 4 + SvelteKit Sandbox</h1>
  <p>Select a demo from the navigation bar above to explore the different draggable behaviors, carousels, and animations!</p>
</div>

<style>
  .welcome {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 60vh;
    color: white;
    text-align: center;
    padding: 2rem;
    font-family: sans-serif;
  }
  h1 {
    font-family: 'Input Mono', monospace;
    font-size: 2.5rem;
    margin-bottom: 1rem;
    color: var(--yellow, #ffd166);
  }
  p {
    font-size: 1.2rem;
    max-width: 600px;
    line-height: 1.5;
  }
</style>
