const replaced = new WeakMap<Node, HTMLElement>()

function isFont(node: Node | null): node is HTMLElement {
  return node instanceof HTMLElement && node.tagName === 'FONT'
}

function remember(text: Node, font: HTMLElement) {
  replaced.set(text, font)
}

function rememberFromRecord(record: MutationRecord) {
  const removedText = [...record.removedNodes].find((node) => node.nodeType === Node.TEXT_NODE)
  const addedFont = [...record.addedNodes].find(isFont)
  if (removedText && addedFont) remember(removedText, addedFont)
}

function syncFont(node: Node, value: string | null) {
  const font = replaced.get(node)
  if (font?.isConnected) font.textContent = value ?? ''
}

function patchValue(proto: object, key: 'nodeValue' | 'data') {
  const desc = Object.getOwnPropertyDescriptor(proto, key)
  if (!desc?.get || !desc.set) return
  Object.defineProperty(proto, key, {
    configurable: true,
    enumerable: desc.enumerable,
    get: desc.get,
    set(value: string | null) {
      desc.set!.call(this, value)
      syncFont(this as Node, value)
    },
  })
}

export function installDomGuard() {
  if (typeof Node === 'undefined' || '__rfDomGuard' in Node.prototype) return
  Object.defineProperty(Node.prototype, '__rfDomGuard', { value: true })

  const removeChild = Node.prototype.removeChild
  Node.prototype.removeChild = function <T extends Node>(child: T): T {
    const font = replaced.get(child)
    if (font?.parentNode === this) return removeChild.call(this, font) as T
    if (child.parentNode !== this) return child
    if (child.nodeType === Node.TEXT_NODE) {
      const nearby = isFont(child.previousSibling)
        ? child.previousSibling
        : isFont(child.nextSibling)
          ? child.nextSibling
          : null
      if (nearby) remember(child, nearby)
    }
    return removeChild.call(this, child) as T
  }

  const insertBefore = Node.prototype.insertBefore
  Node.prototype.insertBefore = function <T extends Node>(node: T, child: Node | null): T {
    const font = child ? replaced.get(child) : undefined
    if (font?.parentNode === this) return insertBefore.call(this, node, font) as T
    if (child && child.parentNode !== this) return insertBefore.call(this, node, null) as T
    return insertBefore.call(this, node, child) as T
  }

  const replaceChild = Node.prototype.replaceChild
  Node.prototype.replaceChild = function <T extends Node>(node: Node, child: T): T {
    const font = replaced.get(child)
    const target = font?.parentNode === this ? font : child
    if (target.parentNode !== this) return child
    const result = replaceChild.call(this, node, target) as T
    if (child.nodeType === Node.TEXT_NODE && isFont(node)) remember(child, node)
    return result
  }

  patchValue(Node.prototype, 'nodeValue')
  patchValue(CharacterData.prototype, 'data')
  patchValue(CharacterData.prototype, 'nodeValue')

  new MutationObserver((records) => {
    for (const record of records) rememberFromRecord(record)
  }).observe(document.documentElement, { childList: true, subtree: true })
}
