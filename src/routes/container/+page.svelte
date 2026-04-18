<script>
  import { onMount, tick } from 'svelte';
  import { createDraggable } from 'animejs';

  onMount(async () => {
    await tick();
    createDraggable('#container-no-scroll .draggable', {
      container: '#container-no-scroll',
      containerPadding: 10,
    });
  });
</script>

<div class="example">
  <div class="example-content example-content-vertical">
    <div id="container-no-scroll" class="container margin">
      <div class="draggable square"></div>
    </div>
  </div>
</div>
