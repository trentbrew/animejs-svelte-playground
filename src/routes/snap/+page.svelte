<script>
  import { onMount } from 'svelte';
  import { createDraggable } from 'animejs';

  onMount(() => {
    createDraggable('#body-snap', {
      container: document.body,
      x: { snap: 200 },
      y: { snap: 100 },
    });
  });
</script>

<div class="example">
  <div class="example-content example-content-vertical">
    <div id="body-snap" class="draggable rectangle"></div>
  </div>
</div>
