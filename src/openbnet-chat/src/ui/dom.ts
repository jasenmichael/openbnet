// The only way this app builds DOM. Strings always become text nodes or attribute values, never markup.

export type Child = Node | string | number | null | undefined | false | Child[];

type Handlers = { [K in keyof HTMLElementEventMap]?: (event: HTMLElementEventMap[K]) => void };

export interface Props {
  class?: string | (string | false | null | undefined)[];
  /** Attributes, set with setAttribute. `on…` attributes are refused. */
  attrs?: Record<string, string | number | boolean | null | undefined>;
  on?: Handlers;
  /** Properties such as value, checked, disabled, type. */
  props?: Record<string, unknown>;
  dataset?: Record<string, string>;
  ref?: (element: HTMLElement) => void;
}

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  options: Props | null = null,
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (options) {
    const classes = Array.isArray(options.class) ? options.class.filter(Boolean).join(' ') : options.class;
    if (classes) element.className = classes;
    for (const [name, value] of Object.entries(options.attrs ?? {})) {
      if (/^on/i.test(name)) throw new Error(`h(): event attribute ${name} not allowed; use on`);
      if (value === false || value === null || value === undefined) continue;
      element.setAttribute(name, value === true ? '' : String(value));
    }
    for (const [name, value] of Object.entries(options.props ?? {})) {
      if (name === 'innerHTML' || name === 'outerHTML') throw new Error('h(): no HTML');
      (element as unknown as Record<string, unknown>)[name] = value;
    }
    for (const [name, value] of Object.entries(options.dataset ?? {})) element.dataset[name] = value;
    for (const [type, handler] of Object.entries(options.on ?? {}))
      element.addEventListener(type, handler as EventListener);
    options.ref?.(element);
  }
  append(element, children);
  return element;
}

export function append(parent: Node, children: Child[]): void {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    if (Array.isArray(child)) append(parent, child);
    else if (child instanceof Node) parent.appendChild(child);
    else parent.appendChild(document.createTextNode(String(child)));
  }
}

/** Replaces all children. */
export function replace(parent: Node, ...children: Child[]): void {
  while (parent.firstChild) parent.removeChild(parent.firstChild);
  append(parent, children);
}

/** A SVG element (for drawn decorations). */
export function svg(tag: string, attrs: Record<string, string | number> = {}, ...children: SVGElement[]): SVGElement {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, String(value));
  for (const child of children) element.appendChild(child);
  return element;
}
