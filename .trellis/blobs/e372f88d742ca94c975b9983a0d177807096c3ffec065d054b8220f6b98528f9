<script>
  import { onMount, tick } from 'svelte';
  import { createDraggable, animate, utils, eases } from 'animejs';

  onMount(async () => {
    await tick();
    const list = [];
    const snap = 60;
    let bodySticky;

    utils.$('#onsnap-callback-x .draggable').forEach((listItemElem, itemIndex) => {
      const draggable = createDraggable(listItemElem, {
        container: '#onsnap-callback-x',
        y: false,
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
          const toIndex = utils.round(0).clamp(0, list.length - 1)(self.destX / snap);
          if (toIndex !== fromIndex) {
            list.splice(fromIndex, 1);
            list.splice(toIndex, 0, self);
            list.forEach((item, i) => {
              if (i !== toIndex) {
                animate(item, {
                  x: i * snap,
                  duration: 750,
                  ease: eases.outElastic(.8, 1)
                });
              }
            });
          }
        }
      });
      draggable.x = itemIndex * snap;
      utils.set(listItemElem, { willChange: 'transform', z: 10 });
      list.push(draggable);
    });

    utils.set('#onsnap-callback-x .list', { width: `${list.length * snap - 10}` });
  });
</script>

<div class="example">
  <div class="example-content">
    <div class="margin margin-overlay"></div>
    <div id="onsnap-callback-x" class="container margin overflow">
      <ul class="list horizontal-list">
        <li class="draggable list-item-x"></li>
        <li class="draggable list-item-x"></li>
        <li class="draggable list-item-x"></li>
        <li class="draggable list-item-x"></li>
        <li class="draggable list-item-x"></li>
        <li class="draggable list-item-x"></li>
        <li class="draggable list-item-x"></li>
        <li class="draggable list-item-x"></li>
        <li class="draggable list-item-x"></li>
        <li class="draggable list-item-x"></li>
      </ul>
    </div>
  </div>
</div>

<style>
  .horizontal-list {
    display: flex;
    flex-direction: row;
    height: 100%;
    margin: 0;
    padding: 0;
    list-style: none;
    position: relative;
    /* Since items will be absolutely positioned inside */
  }
  .list-item-x {
    position: absolute;
    height: calc(var(--one-cell) * 3 - 20px - 20px);
    width: calc(var(--one-cell) * 0.5);
    background-color: var(--red, #ff4b4b);
  }
  .list-item-x:nth-child(even) {
    background-color: var(--yellow, #ffd166);
  }
</style>
