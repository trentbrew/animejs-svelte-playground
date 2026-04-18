<script>
  import { onMount, onDestroy } from 'svelte';
  import { createDraggable, createAnimatable, createTimer, animate, utils } from 'animejs';

  let flickData = { width: 290, speedX: 2, wheelY: 0 };
  let wheelDeltaAnim;
  let flickCarouselElem;
  let timer;

  function onWheel(e) {
    if (!wheelDeltaAnim) return;
    e.preventDefault();
    flickData.wheelY = utils.lerp(flickData.wheelY, e.deltaY, .2);
    wheelDeltaAnim.refresh().restart();
  }

  onMount(() => {
    [ flickCarouselElem ] = utils.$('#infinite-flick .carousel');
    const flickLength = utils.$('#infinite-flick .carousel-item').length;

    utils.set(flickCarouselElem, { width: `${flickLength * flickData.width - 10}` });

    const flickAnimatable = createAnimatable(flickCarouselElem, {
      x: 0,
      modifier: utils.wrap(-flickData.width * (flickLength / 2), 0),
    });

    const flickDraggable = createDraggable(flickData, {
      trigger: '#infinite-flick',
      y: false,
      onGrab: () => animate(flickData, { speedX: 0, duration: 500 }),
      onRelease: () => animate(flickData, { speedX: 2, duration: 500 }),
      releaseStiffness: 10,
    });

    timer = createTimer({
      onUpdate: () => {
        const { x } = flickAnimatable;
        x(Number(x()) - flickData.speedX + flickDraggable.deltaX - flickData.wheelY);
      }
    });

    wheelDeltaAnim = animate(flickData, {
      wheelY: () => 0,
      duration: 500,
      autoplay: false,
    });
    
    flickCarouselElem.addEventListener('wheel', onWheel, { passive: false });
  });

  onDestroy(() => {
      if (timer) timer.pause();
      if (flickCarouselElem) {
         flickCarouselElem.removeEventListener('wheel', onWheel);
      }
  });
</script>

<div class="example">
  <div class="example-content example-content-vertical">
    <div class="margin margin-overlay"></div>
    <div id="infinite-flick" class="flicker container margin">
      <ul class="carousel">
        <li class="draggable carousel-item">1</li>
        <li class="draggable carousel-item">2</li>
        <li class="draggable carousel-item">1</li>
        <li class="draggable carousel-item">2</li>
      </ul>
    </div>
  </div>
</div>
