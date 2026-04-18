<script>
  import { onMount } from 'svelte';
  import { createDraggable, utils } from 'animejs';

  onMount(() => {
    const [ snapCarouselElem ] = utils.$('#snap-carousel .carousel');
    const snapCarouselItems = utils.$('#snap-carousel .carousel-item');

    const snapTo = snapCarouselItems.map(el => -el.offsetLeft);

    createDraggable(snapCarouselElem, {
      trigger: '#snap-carousel',
      x: { modifier: utils.wrap(snapTo[Math.floor(snapTo.length / 2)], 0) },
      y: false,
      snap: snapTo,
    });
  });
</script>

<div class="example">
  <div class="example-content example-content-vertical">
    <div class="margin margin-overlay"></div>
    <div id="snap-carousel" class="flicker container margin">
      <ul class="carousel">
        <!-- svelte-ignore a11y_missing_content -->
        <a href="https://animejs.com" target="_blank" class="draggable carousel-item"></a>
        <li class="draggable carousel-item"><a href="https://animejs.com" target="_blank" class="carousel-link"></a></li>
        <!-- svelte-ignore a11y_missing_content -->
        <a href="https://animejs.com" target="_blank" class="draggable carousel-item"></a>
        <li class="draggable carousel-item"><a href="https://animejs.com" target="_blank" class="carousel-link"></a></li>
        <!-- svelte-ignore a11y_missing_content -->
        <a href="https://animejs.com" target="_blank" class="draggable carousel-item"></a>
        <li class="draggable carousel-item"><a href="https://animejs.com" target="_blank" class="carousel-link"></a></li>
        <!-- svelte-ignore a11y_missing_content -->
        <a href="https://animejs.com" target="_blank" class="draggable carousel-item"></a>
        <li class="draggable carousel-item"><a href="https://animejs.com" target="_blank" class="carousel-link"></a></li>
      </ul>
    </div>
  </div>
</div>
