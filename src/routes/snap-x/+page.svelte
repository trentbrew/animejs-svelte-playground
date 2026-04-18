<script>
  import { onMount } from 'svelte';
  import { createDraggable, animate } from 'animejs';

  let rangeXEl;
  let animateRangeX;

  onMount(() => {
    const rangeX = createDraggable(rangeXEl, {
      container: '.range-x',
      containerPadding: 10,
      snap: 200,
      y: false,
      onGrab: () => animateRangeX.pause(), 
      onSettle: () => {
        animateRangeX.refresh().restart();
      }
    });

    animateRangeX = animate(rangeX, {
      progressX: el => el.progressX > .5 ? 0 : 1,
      duration: 1500,
      ease: 'inOut(3)',
      onLoop: self => self.refresh()
    });
  });
</script>

<div class="example">
  <div class="example-content example-content-vertical">
    <div class="range margin range-x">
      <div class="draggable square" bind:this={rangeXEl}></div>
    </div>
  </div>
</div>
