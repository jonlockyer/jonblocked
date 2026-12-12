import {shapes} from "./rules.mjs";

export function miniature(id) {
  const root = document.createElement("span");
  root.className = "mini";
  root.setAttribute("aria-hidden","true");
  const shape = shapes[id];
  root.style.setProperty("--mw", Math.max(...shape.map(([x])=>x))+1);
  root.style.setProperty("--mh", Math.max(...shape.map(([,y])=>y))+1);
  root.style.setProperty("--block","var(--t"+(id%8+1)+")");
  for (const [x,y] of shape) {
    const dot = document.createElement("i"); dot.style.gridArea = (y+1)+" / "+(x+1);
    root.append(dot);
  }
  return root;
}
