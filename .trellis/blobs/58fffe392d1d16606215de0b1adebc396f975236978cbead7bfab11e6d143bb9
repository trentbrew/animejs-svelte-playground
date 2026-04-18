<script>
  import { onMount } from 'svelte';
  import { createDraggable, createSpring } from 'animejs';

  onMount(() => {
    createDraggable('.range-y .draggable', {
      container: '.range-y',
      containerPadding: 10,
      snap: 200,
      x: false,
      cursor: { onHover: 'ns-resize', onGrab: 'move' },
      releaseEase: createSpring({
        mass: 1,
        stiffness: 400,
        damping: 30
      }),
    });
  });
</script>

<div class="example">
  <div class="example-content">
    <div class="range margin range-y">
      <div class="draggable square"></div>
    </div>
  </div>
</div>
