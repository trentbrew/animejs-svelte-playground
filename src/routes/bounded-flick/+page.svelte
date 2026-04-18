<script>
  import { onMount } from 'svelte';
  import { createDraggable, utils } from 'animejs';

  onMount(() => {
    const boundedFlickLength = utils.$('#bounded-flick .carousel-item').length;
    const boundedFlickWidth = 290;

    createDraggable('#bounded-flick .carousel', {
      container: [0, 0, 0, -boundedFlickWidth * (boundedFlickLength - 1)],
      y: false,
      snap: boundedFlickWidth,
    });

    utils.set('#bounded-flick .carousel', {
      width: `${boundedFlickLength * boundedFlickWidth - 10}`
    });
  });
</script>

<div class="example">
  <div class="example-content example-content-vertical">
    <div class="margin margin-overlay"></div>
    <div id="bounded-flick" class="flicker container margin">
      <ul class="carousel">
        <li class="draggable carousel-item"></li>
        <li class="draggable carousel-item"></li>
        <li class="draggable carousel-item"></li>
        <li class="draggable carousel-item"></li>
      </ul>
    </div>
  </div>
</div>
