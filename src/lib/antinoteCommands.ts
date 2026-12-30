import { toast } from 'sonner';
import { ocrMacClipboardImage, ocrPastedImageBlob } from './noteOcr';

function getTextBeforeCaret(range: Range): { node: Text; offset: number; text: string } | null {
  if (range.startContainer.nodeType === Node.TEXT_NODE) {
    const node = range.startContainer as Text;
    return {
      node,
      offset: range.startOffset,
      text: (node.textContent ?? '').slice(0, range.startOffset),
    };
  }
  // Safari/WKWebView sometimes places caret on the parent Element right after a Text node
  if (range.startContainer.nodeType === Node.ELEMENT_NODE && range.startOffset > 0) {
    const prev = range.startContainer.childNodes[range.startOffset - 1];
    if (prev && prev.nodeType === Node.TEXT_NODE) {
      const node = prev as Text;
      const len = (node.textContent ?? '').length;
      return { node, offset: len, text: node.textContent ?? '' };
    }
  }
  return null;
}

function placeCaretAtEndOfNode(sel: Selection, node: Node) {
  const nextRange = document.createRange();
  if (node.nodeType === Node.TEXT_NODE) {
    nextRange.setStart(node, (node.textContent ?? '').length);
  } else {
    nextRange.setStart(node, node.childNodes.length);
  }
  nextRange.collapse(true);
  sel.removeAllRanges();
  sel.addRange(nextRange);
}

function replaceCommandToken(
  sel: Selection,
  node: Text,
  endOffset: number,
  tokenLen: number,
  badgeAttr: 'data-num' | 'data-todo',
  badgeVal: string,
  badgeText: string,
) {
  const delRange = document.createRange();
  delRange.setStart(node, Math.max(0, endOffset - tokenLen));
  delRange.setEnd(node, endOffset);
  delRange.deleteContents();

  const span = document.createElement('span');
  span.setAttribute(badgeAttr, badgeVal);
  span.setAttribute('contenteditable', 'false');
  span.textContent = badgeText;

  const space = document.createTextNode('\u00a0');
  delRange.insertNode(space);
  delRange.insertNode(span);
  placeCaretAtEndOfNode(sel, space);
}

function findDirectBlock(node: Node, editorEl: HTMLDivElement): HTMLElement | null {
  let cur: Node | null = node;
  while (cur && cur.parentNode && cur.parentNode !== editorEl) {
    cur = cur.parentNode;
  }
  if (cur && cur !== editorEl && cur instanceof HTMLElement) {
    const tag = cur.tagName;
    if (tag === 'DIV' || tag === 'P' || tag === 'LI') {
      return cur;
    }
  }
  return null;
}

function insertContinuationLine(
  editorEl: HTMLDivElement,
  blockEl: HTMLElement | null,
  range: Range,
  sel: Selection,
  badgeAttr: 'data-num' | 'data-todo',
  badgeVal: string,
  badgeText: string,
) {
  const nextDiv = document.createElement('div');
  const span = document.createElement('span');
  span.setAttribute(badgeAttr, badgeVal);
  span.setAttribute('contenteditable', 'false');
  span.textContent = badgeText;
  const space = document.createTextNode('\u00a0');
  nextDiv.appendChild(span);
  nextDiv.appendChild(space);

  let hasTail = false;
  if (blockEl && blockEl.parentNode === editorEl) {
    // Move any trailing content after the caret inside blockEl to nextDiv
    const tailRange = document.createRange();
    tailRange.setStart(range.endContainer, range.endOffset);
    tailRange.setEnd(blockEl, blockEl.childNodes.length);
    const tail = tailRange.extractContents();
    if (tail.textContent && tail.textContent.length > 0) {
      nextDiv.appendChild(tail);
      hasTail = true;
    }
    editorEl.insertBefore(nextDiv, blockEl.nextSibling);
  } else {
    // Caret is directly in editorEl (first line wasn't wrapped in a <div>)
    let anchor: Node | null = range.endContainer;
    while (anchor && anchor.parentNode && anchor.parentNode !== editorEl) {
      anchor = anchor.parentNode;
    }
    if (anchor && anchor.parentNode === editorEl) {
      editorEl.insertBefore(nextDiv, anchor.nextSibling);
    } else {
      editorEl.appendChild(nextDiv);
    }
  }

  if (!hasTail) {
    nextDiv.appendChild(document.createElement('br'));
  }

  // Force synchronous layout before placing selection so Blink/WebKit anchors inside `space`
  void nextDiv.offsetHeight;
  placeCaretAtEndOfNode(sel, space);
}

function markSwallowed(editorEl: HTMLDivElement, kind: 'space' | 'enter') {
  editorEl.dataset.antinoteSwallow = `${kind}:${Date.now()}`;
}

function shouldSwallowBeforeInput(
  editorEl: HTMLDivElement,
  inputType: string,
  data: string | null,
): boolean {
  const raw = editorEl.dataset.antinoteSwallow;
  if (!raw) return false;
  const [kind, tsStr] = raw.split(':');
  const age = Date.now() - Number(tsStr || '0');
  if (age > 150) {
    delete editorEl.dataset.antinoteSwallow;
    return false;
  }
  if (kind === 'space' && (data === ' ' || data === '\u00a0')) {
    delete editorEl.dataset.antinoteSwallow;
    return true;
  }
  if (
    kind === 'enter' &&
    (inputType === 'insertParagraph' || inputType === 'insertLineBreak' || data === '\n')
  ) {
    delete editorEl.dataset.antinoteSwallow;
    return true;
  }
  return false;
}

function runCommandOrContinuation(
  trigger: 'space' | 'enter',
  editorEl: HTMLDivElement,
  onChanged: (html: string) => void,
): boolean {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount || !sel.isCollapsed) return false;
  const range = sel.getRangeAt(0);

  // 1. Trigger ~list or ~to-do on Space or Enter
  const info = getTextBeforeCaret(range);
  if (info) {
    const normalized = info.text.replace(/\u00a0/g, ' ');
    const listMatch = normalized.match(/(^|\s)(~list)$/i);
    const todoMatch = normalized.match(/(^|\s)(~to-?do)$/i);

    if (listMatch) {
      replaceCommandToken(
        sel,
        info.node,
        info.offset,
        listMatch[2].length,
        'data-num',
        '1',
        '1.',
      );
      onChanged(editorEl.innerHTML);
      return true;
    }

    if (todoMatch) {
      replaceCommandToken(
        sel,
        info.node,
        info.offset,
        todoMatch[2].length,
        'data-todo',
        '0',
        '☐',
      );
      onChanged(editorEl.innerHTML);
      return true;
    }
  }

  // 2. Continue numbered list or checklist automatically on Enter
  if (trigger === 'enter') {
    const blockEl = findDirectBlock(range.startContainer, editorEl);

    const findLineBadge = (attr: 'data-todo' | 'data-num'): HTMLElement | null => {
      if (blockEl) {
        return blockEl.querySelector(`span[${attr}]`) as HTMLElement | null;
      }
      let cur: Node | null = range.startContainer;
      while (cur && cur.parentNode && cur.parentNode !== editorEl) {
        cur = cur.parentNode;
      }
      while (cur) {
        if (cur instanceof HTMLElement) {
          if (cur.hasAttribute(attr)) return cur;
          if (cur.tagName === 'BR' || cur.tagName === 'DIV' || cur.tagName === 'P') break;
        }
        cur = cur.previousSibling;
      }
      return null;
    };

    const todoSpan = findLineBadge('data-todo');
    if (todoSpan) {
      const blockText = (blockEl?.textContent ?? '').replace(/[☐☑\u00a0]/g, '').trim();
      if (blockEl && blockText.length === 0) {
        blockEl.innerHTML = '<br>';
        const exitRange = document.createRange();
        exitRange.setStart(blockEl, 0);
        exitRange.collapse(true);
        sel.removeAllRanges();
        sel.addRange(exitRange);
        onChanged(editorEl.innerHTML);
        return true;
      }
      insertContinuationLine(editorEl, blockEl, range, sel, 'data-todo', '0', '☐');
      onChanged(editorEl.innerHTML);
      return true;
    }

    const numSpan = findLineBadge('data-num');
    if (numSpan) {
      const curNum = Number(numSpan.getAttribute('data-num') ?? '1') || 1;
      const blockText = (blockEl?.textContent ?? '')
        .replace(/^\s*\d+\.\s*/, '')
        .replace(/\u00a0/g, '')
        .trim();
      if (blockEl && blockText.length === 0) {
        blockEl.innerHTML = '<br>';
        const exitRange = document.createRange();
        exitRange.setStart(blockEl, 0);
        exitRange.collapse(true);
        sel.removeAllRanges();
        sel.addRange(exitRange);
        onChanged(editorEl.innerHTML);
        return true;
      }
      const nextNum = curNum + 1;
      insertContinuationLine(
        editorEl,
        blockEl,
        range,
        sel,
        'data-num',
        String(nextNum),
        `${nextNum}.`,
      );
      onChanged(editorEl.innerHTML);
      return true;
    }
  }

  return false;
}

/**
 * Handles Antinote-style `~list` (numbered list) and `~to-do` / `~todo` (interactive checklist)
 * on Space or Enter, plus auto-continuation on Enter — works identically in Chrome, Safari & WKWebView.
 */
export function tryHandleAntinoteCommandKey(
  e: React.KeyboardEvent<HTMLDivElement>,
  editorEl: HTMLDivElement | null,
  onChanged: (html: string) => void,
): boolean {
  if (!editorEl) return false;
  if (e.key === ' ') {
    if (runCommandOrContinuation('space', editorEl, onChanged)) {
      e.preventDefault();
      e.stopPropagation();
      markSwallowed(editorEl, 'space');
      return true;
    }
  } else if (e.key === 'Enter' && !e.shiftKey) {
    if (runCommandOrContinuation('enter', editorEl, onChanged)) {
      e.preventDefault();
      e.stopPropagation();
      markSwallowed(editorEl, 'enter');
      return true;
    }
  }
  return false;
}

/**
 * Native `beforeinput` companion for macOS WKWebView, mobile keyboards, and Chromium IME/CDP:
 * swallows duplicate Space/Enter default insertions after keydown handled them, and also
 * handles mobile/IME inputs where keydown reports 'Unidentified'.
 */
export function handleAntinoteBeforeInput(
  e: React.FormEvent<HTMLDivElement>,
  editorEl: HTMLDivElement | null,
  onChanged: (html: string) => void,
) {
  if (!editorEl) return;
  const native = e.nativeEvent as InputEvent;
  const inputType = native.inputType ?? '';
  const data = native.data ?? null;

  if (shouldSwallowBeforeInput(editorEl, inputType, data)) {
    e.preventDefault();
    return;
  }

  if (data === ' ' || data === '\u00a0') {
    if (runCommandOrContinuation('space', editorEl, onChanged)) {
      e.preventDefault();
    }
  } else if (inputType === 'insertParagraph' || inputType === 'insertLineBreak') {
    if (runCommandOrContinuation('enter', editorEl, onChanged)) {
      e.preventDefault();
    }
  }
}

/**
 * Toggles an interactive checklist checkbox (<span data-todo="0|1">) when clicked.
 */
export function handleAntinoteEditorClick(
  e: React.MouseEvent<HTMLDivElement>,
  editorEl: HTMLDivElement | null,
  onChanged: (html: string) => void,
) {
  const target = e.target as HTMLElement | null;
  if (!target || !editorEl) return;
  const todoEl = target.closest('span[data-todo]') as HTMLElement | null;
  if (!todoEl) return;

  e.preventDefault();
  const next = todoEl.getAttribute('data-todo') === '1' ? '0' : '1';
  todoEl.setAttribute('data-todo', next);
  todoEl.textContent = next === '1' ? '☑' : '☐';
  onChanged(editorEl.innerHTML);
}

/**
 * Handles paste in Scratchbook:
 * - Image in clipboardData OR native macOS NSPasteboard -> Apple Vision OCR (~120ms, 0 idle RAM)
 * - Plain text -> clean text paste
 */
export async function handleAntinotePaste(
  e: React.ClipboardEvent<HTMLDivElement>,
  editorEl: HTMLDivElement | null,
  onChanged: (html: string) => void,
) {
  const items = Array.from(e.clipboardData?.items ?? []);
  const imageItem = items.find((item) => item.type.startsWith('image/'));
  const plain = e.clipboardData?.getData('text/plain') ?? '';

  if (imageItem) {
    e.preventDefault();
    const toastId = toast.loading('Reading text from image...');
    try {
      // Zero-copy native macOS NSPasteboard read first (skips 20MB Base64 IPC!)
      let extracted = await ocrMacClipboardImage();
      if (!extracted) {
        const blob = imageItem.getAsFile();
        if (!blob) {
          toast.dismiss(toastId);
          return;
        }
        extracted = await ocrPastedImageBlob(blob);
      }
      editorEl?.focus();
      document.execCommand('insertText', false, extracted);
      if (editorEl) onChanged(editorEl.innerHTML);
      toast.success('Extracted text from image', { id: toastId });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'string'
            ? err
            : 'Could not read text from image';
      toast.error(msg, { id: toastId });
    }
    return;
  }

  // On macOS WKWebView, pasting a screenshot often yields empty plain text & no web clipboardData image.
  // Check macOS native NSPasteboard directly via Tauri Vision OCR!
  if (!plain) {
    e.preventDefault();
    const toastId = toast.loading('Checking clipboard image...');
    try {
      const extracted = await ocrMacClipboardImage();
      if (extracted) {
        editorEl?.focus();
        document.execCommand('insertText', false, extracted);
        if (editorEl) onChanged(editorEl.innerHTML);
        toast.success('Extracted text from image', { id: toastId });
      } else {
        toast.dismiss(toastId);
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'string'
            ? err
            : 'Could not read text from image';
      toast.error(msg, { id: toastId });
    }
    return;
  }

  e.preventDefault();
  document.execCommand('insertText', false, plain);
  if (editorEl) onChanged(editorEl.innerHTML);
}

/**
 * Focuses the Scratchbook contentEditable editor on a fresh ready-to-paste line:
 * - If empty: focuses at start.
 * - If non-empty: ensures a clean trailing empty `<div><br></div>` and places caret inside it.
 */
export function focusEditorOnNewLine(editorEl: HTMLDivElement | null) {
  if (!editorEl) return;
  editorEl.focus({ preventScroll: true });
  const sel = window.getSelection();
  if (!sel) return;

  const hasContent = (editorEl.textContent ?? '').replace(/\u00a0/g, '').trim().length > 0;
  if (!hasContent) {
    const r = document.createRange();
    r.selectNodeContents(editorEl);
    r.collapse(true);
    sel.removeAllRanges();
    sel.addRange(r);
    return;
  }

  const last = editorEl.lastChild;
  const isTrailingEmptyLine =
    last instanceof HTMLElement &&
    last.tagName === 'DIV' &&
    (last.textContent ?? '').replace(/\u00a0/g, '').trim().length === 0;

  let targetDiv: HTMLElement;
  if (isTrailingEmptyLine) {
    targetDiv = last;
  } else {
    targetDiv = document.createElement('div');
    targetDiv.appendChild(document.createElement('br'));
    editorEl.appendChild(targetDiv);
  }

  const r = document.createRange();
  r.setStart(targetDiv, 0);
  r.collapse(true);
  sel.removeAllRanges();
  sel.addRange(r);
}
