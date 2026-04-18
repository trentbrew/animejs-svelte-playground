<script>
  import { onMount, tick } from 'svelte';
  import { createDraggable } from 'animejs';

  onMount(async () => {
    await tick();
    createDraggable('#transformed-container .draggable', {
      container: '#transformed-container',
      containerPadding: 10,
    });
  });
</script>

<div class="example">
  <div class="example-content example-content-vertical transformed-example">
    <div class="margin margin-overlay"></div>
    <div id="transformed-container" class="container overflow margin">
      <div class="scroller grid">
        <div class="draggable square"></div>
      </div>
    </div>
  </div>
</div>
