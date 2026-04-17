import { cssEscape } from "./cssEscape";

export function getDomPath(element: Element): string {
  const parts: string[] = [];
  let current: Element | null = element;

  while (current && current.nodeType === Node.ELEMENT_NODE && current !== document.body) {
    const tag = current.tagName.toLowerCase();
    const id = current.id ? `#${cssEscape(current.id)}` : "";
    if (id) {
      parts.unshift(`${tag}${id}`);
      break;
    }

    const parent: Element | null = current.parentElement;
    if (!parent) break;
    const currentTag = current.tagName;
    const siblings = Array.from(parent.children).filter((child: Element) => child.tagName === currentTag);
    const index = siblings.indexOf(current) + 1;
    parts.unshift(`${tag}:nth-of-type(${index})`);
    current = parent;
  }

  return parts.join(" > ");
}

export function queryByDomPath(path: string): HTMLElement | null {
  try {
    return document.querySelector(path);
  } catch {
    return null;
  }
}
