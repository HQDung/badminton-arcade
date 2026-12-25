/** Untransformed document layout, including real nested offsets and scrolling.
 * Canvas pointer coordinates still use its visible rect to invert entrance scaling. */
export function fishingLayoutTop(element: HTMLElement): number {
  let top=0
  let node: HTMLElement | null=element
  while(node) {top+=node.offsetTop;node=node.offsetParent as HTMLElement|null}
  node=element.parentElement
  while(node) {top-=node.scrollTop;node=node.parentElement}
  return top-window.scrollY
}
