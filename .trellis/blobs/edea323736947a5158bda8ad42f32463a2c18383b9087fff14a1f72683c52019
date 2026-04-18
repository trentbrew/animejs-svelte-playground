<script>
  import { onMount } from 'svelte';
  import { createDraggable } from 'animejs';

  onMount(() => {
    createDraggable('#array-container .draggable', {
      container: [0, 200, 200, 0],
      containerPadding: 50,
    });
  });
</script>

<div class="example">
  <div class="example-content example-content-vertical">
    <div id="array-container" class="container margin">
      <div class="draggable square"></div>
    </div>
  </div>
</div>
