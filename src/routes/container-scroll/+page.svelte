<script>
  import { onMount, tick } from 'svelte';
  import { createDraggable } from 'animejs';

  onMount(async () => {
    await tick();
    createDraggable('#container-scroll .draggable', {
      container: '#container-scroll',
      containerPadding: 10,
      scrollThreshold: 10,
    });
  });
</script>

<div class="example">
  <div class="example-content example-content-vertical">
    <div class="margin margin-overlay"></div>
    <div id="container-scroll" class="container margin overflow">
      <div class="scroller grid">
        <div class="draggable square"></div>
      </div>
    </div>
  </div>
</div>
