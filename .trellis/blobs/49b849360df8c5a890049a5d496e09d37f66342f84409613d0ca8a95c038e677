<script>
  import { onMount } from 'svelte';
  import { createDraggable, utils } from 'animejs';

  onMount(() => {
    const dynamicDraggables = utils.$('.dynamic .draggable').map(el => {
      return createDraggable(el, {
        container: '.dynamic',
        containerPadding: 10,
        snap: 1,
        containerFriction: 1,
      });
    });

    if (dynamicDraggables.length >= 3) {
      const [ left, right, center ] = dynamicDraggables;

      if(left.containerPadding) left.containerPadding[1] = 100;
      if(right.containerPadding) right.containerPadding[3] = 100;
      center.parameters.containerPadding = () => [10, Math.abs(right.x - 10), 10, left.x + 10];
      center.refresh();

      left.onUpdate = ({ x }) => {
        right.containerPadding[3] = x + 90;
        center.refresh();
      }

      right.onUpdate = ({ x }) => {
        left.containerPadding[1] = Math.abs(x - 90);
        center.refresh();
      }
    }
  });
</script>

<div class="example">
  <div class="example-content example-content-vertical">
    <div class="range margin dynamic">
      <div class="draggable bar bar-left"></div>
      <div class="draggable bar bar-right"></div>
      <div class="draggable square"></div>
    </div>
  </div>
</div>
