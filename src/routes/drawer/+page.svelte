<script>
  import { onMount, onDestroy } from 'svelte';
  import { createDraggable, animate, createTimeline, stagger, utils } from 'animejs';
  import { blockScrolling, enableScrolling } from '$lib/scroll';

  let drawerEl;
  let drawerInstance;
  let prevBtn;
  let nextBtn;

  // callbacks for buttons
  let prev, next;

  function toggleDrawer() {
    if (!drawerInstance) return;
    drawerInstance.stop();
    animate(drawerInstance, {
      progressY: drawerInstance.y < 100 ? 1 : 0,
      duration: 375,
      ease: 'out(4)',
    });
  }

  onMount(() => {
    const drawerOpenAnim = createTimeline({
      autoplay: false,
      defaults: { ease: 'linear' }
    })
    .add('#draggables', {
      y: [10, 0],
      scale: el => [1 - (20 / el.offsetWidth), 1],
      borderRadius: ['.5rem', 0],
      opacity: [.5, 1],
    }, 0)
    .add(document.body, {
      backgroundColor: { from: '#000' },
    }, 0)
    .add(drawerEl, {
      opacity: [1, 0],
      duration: 10,
      delay: 990,
      ease: 'out(4)',
    }, 0);

    drawerInstance = createDraggable(drawerEl, {
      container: () => drawerEl ? [0, drawerEl.offsetWidth, drawerEl.offsetHeight, 0] : [0, 0, 0, 0],
      y: { snap: (self) => self.$target.offsetHeight },
      x: false,
      velocityMultiplier: 4,
      containerFriction: 1,
      onUpdate: (self) => {
        drawerOpenAnim.progress = self.progressY;
        self.progressY < .95 ? blockScrolling() : enableScrolling();
      },
      onResize: (self) => {
        self.progressY = self.progressY > .5 ? 1 : 0
      }
    });

    drawerInstance.progressY = 1;

    createDraggable('#nested-draggable', {
      container: '.drawer',
    });

    // MAP PROPS Carousel Setup inside Drawer
    const carouselItems = utils.$('#map-props .carousel-item');
    const itemAngle = 360 / carouselItems.length;

    utils.set('#map-props .carousel-item', {
      top: '50%', left: '50%', x: '-50%', y: '-50%', rotateY: stagger(itemAngle), z: 'min(40vw, 200px)',
    });

    const carousel = createDraggable('#map-props .carousel', {
      trigger: '#map-props',
      x: { mapTo: 'rotateY' },
      y: false,
      snap: itemAngle,
      dragSpeed: .4,
      releaseStiffness: 10,
      containerPadding: 10,
    });

    [ prevBtn, nextBtn ] = utils.$('.carousel-buttons .button');

    prev = e => {
      e.preventDefault();
      animate(carousel, { x: utils.snap(carousel.x + 40, itemAngle), duration: 500, ease: 'out(4)' });
    }
    next = e => {
      e.preventDefault();
      animate(carousel, { x: utils.snap(carousel.x - 40, itemAngle), duration: 500, ease: 'out(4)' });
    }

    if(prevBtn) prevBtn.addEventListener('click', prev);
    if(nextBtn) nextBtn.addEventListener('click', next);
  });

  onDestroy(() => {
    if (drawerInstance) drawerInstance.stop();
    if(prevBtn) prevBtn.removeEventListener('click', prev);
    if(nextBtn) nextBtn.removeEventListener('click', next);
  });
</script>

<div class="example">
  <div id="fixed-container" class="example-content">
    <div id="fixed" class="draggable rectangle">
      <button id="toggle-drawer" class="button" on:click={toggleDrawer}><span>Toggle Drawer</span></button>
    </div>
  </div>
</div>

<div class="drawer" bind:this={drawerEl}>
  <div id="nested-draggable" class="draggable square"></div>
  <div class="drawer-trigger"></div>
  <div class="drawer-content">
    <div id="map-props">
      <ul class="carousel">
        <li class="draggable carousel-item"></li>
        <li class="draggable carousel-item"></li>
        <li class="draggable carousel-item"></li>
        <li class="draggable carousel-item"></li>
        <li class="draggable carousel-item"></li>
        <li class="draggable carousel-item"></li>
        <li class="draggable carousel-item"></li>
        <li class="draggable carousel-item"></li>
        <li class="draggable carousel-item"></li>
        <li class="draggable carousel-item"></li>
        <li class="draggable carousel-item"></li>
        <li class="draggable carousel-item"></li>
      </ul>
    </div>
      <fieldset class="carousel-buttons">
        <button class="button carousel-prev">PREV</button>
        <button class="button carousel-next">NEXT</button>
      </fieldset>
    <p>
      This is the drawer content. <a href="https://animejs.com">This is a link with a <span>span</span>.</a> Lorem ipsum dolor sit amet, consectetur adipiscing elit. Aliquam iaculis cursus nisi sit amet pulvinar...
    </p>
  </div>
</div>
