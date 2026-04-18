import { utils } from 'animejs';

export let scrollStyles;
export let scrollTop;

export function blockScrolling() {
  if (scrollStyles) return;
  const scrollElem = document.scrollingElement;
  scrollTop = scrollElem.scrollTop;
  scrollStyles = utils.set([document.documentElement, scrollElem], {
    overflow: 'hidden', position: 'sticky', height: window.innerHeight - 1 + 'px'
  });
}

export function enableScrolling() {
  if (!scrollStyles) return;
  scrollStyles.revert();
  scrollStyles = null;
  window.scrollTo({ top: scrollTop, behavior: 'instant' });
}
