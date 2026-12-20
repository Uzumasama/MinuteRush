export function h(tag, attrs = {}, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs ?? {})) {
    if (value == null || value === false) continue;
    if (key === 'class') element.className = value;
    else if (key === 'dataset') {
      for (const [name, item] of Object.entries(value)) element.dataset[name] = String(item);
    } else if (/^on[A-Z]/.test(key) && typeof value === 'function') {
      element.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key === 'textContent') element.textContent = String(value);
    else if (value === true) element.setAttribute(key, '');
    else element.setAttribute(key, String(value));
  }
  const append = child => {
    if (Array.isArray(child)) child.forEach(append);
    else if (child != null && child !== false) element.append(child instanceof Node ? child : document.createTextNode(String(child)));
  };
  children.forEach(append);
  return element;
}
