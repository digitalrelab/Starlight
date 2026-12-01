const isCutOff = (element: Element) =>
  element.scrollWidth > element.clientWidth && getComputedStyle(element).textOverflow === "ellipsis";

export const hasCutOffText = (element: Element) => [element, ...element.querySelectorAll("*")].some(isCutOff);
