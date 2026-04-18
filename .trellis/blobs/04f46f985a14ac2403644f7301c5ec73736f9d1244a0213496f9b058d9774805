<script>
  import { onMount, tick } from 'svelte';
  import { createDraggable, animate, utils, eases } from 'animejs';

  onMount(async () => {
    await tick();
    const list = [];
    const snap = 60;
    let bodySticky;

    utils.$('#onsnap-callback .draggable').forEach((listItemElem, itemIndex) => {
      const draggable = createDraggable(listItemElem, {
        container: '#onsnap-callback',
        x: false,
        containerPadding: 10,
        snap,
        onGrab: self => {
          animate(self.$target, { scale: 1.05, duration: 350 });
          bodySticky = utils.set(document.scrollingElement, { position: 'sticky' })
        },
        onRelease: self => {
          animate(self.$target, { scale: 1.00, duration: 450 });
          if(bodySticky) bodySticky.revert();
        },
        onSnap: self => {
          const fromIndex = list.indexOf(self);
          const toIndex = utils.round(0).clamp(0, list.length - 1)(self.destY / snap);
          if (toIndex !== fromIndex) {
            list.splice(fromIndex, 1);
            list.splice(toIndex, 0, self);
            list.forEach((item, i) => {
              if (i !== toIndex) {
                animate(item, {
                  y: i * snap,
                  duration: 750,
                  ease: eases.outElastic(.8, 1)
                });
              }
            });
          }
        }
      });
      draggable.y = itemIndex * snap;
      utils.set(listItemElem, { willChange: 'transform', z: 10 });
      list.push(draggable);
    });

    utils.set('#onsnap-callback .list', { height: `${list.length * snap - 10}` });
  });
</script>

<div class="example">
  <div class="example-content example-content-vertical">
    <div class="margin margin-overlay"></div>
    <div id="onsnap-callback" class="container margin overflow">
      <ul class="list">
        <li class="draggable list-item"></li>
        <li class="draggable list-item"></li>
        <li class="draggable list-item"></li>
        <li class="draggable list-item"></li>
        <li class="draggable list-item"></li>
        <li class="draggable list-item"></li>
        <li class="draggable list-item"></li>
        <li class="draggable list-item"></li>
        <li class="draggable list-item"></li>
        <li class="draggable list-item"></li>
      </ul>
    </div>
  </div>
</div>
