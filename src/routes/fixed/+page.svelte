<script>
  import { onMount } from 'svelte';
  import { createDraggable, utils } from 'animejs';

  let logVelocity = 0;
  
  onMount(() => {
    createDraggable('#fixed', {
      container: document.body,
      onDrag: self => {
        logVelocity = utils.round(self.velocity, 3);
      }
    });
  });
</script>

<div class="example">
  <div id="fixed-container" class="example-content">
    <div id="fixed" class="draggable rectangle">
      <!-- We removed toggle drawer from here since drawer is its own route -->
    </div>
  </div>
</div>
