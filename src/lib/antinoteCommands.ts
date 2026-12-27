import { toast } from 'sonner';
import { ocrPastedImageBlob } from './noteOcr';

function insertTodoRowAtCaret() {
  const html = '<span data-todo="0" contenteditable="false">☐</span>&nbsp;';
  document.execCommand('insertHTML', false, html);
}

/**
 * Checks if the text node directly before the caret ends with `~list` or `~to-do` / `~todo`.
 * Triggered on Space or Enter to transform into a numbered list or interactive checklist.
 */
export function tryHandleAntinoteCommandKey(
  e: React.KeyboardEvent<HTMLDivElement>,
  editorEl: HTMLDivElement | null,
  onChanged: (html: string) => void,
): boolean {
  if (!editorEl) return false;

  const sel = window.getSelection();
  if (!sel || !sel.rangeCount || !sel.isCollapsed) return false;
  const range = sel.getRangeAt(0);

  // 1. Trigger ~list or ~to-do on Space or Enter
  if (e.key === ' ' || e.key === 'Enter') {
    const node = range.startContainer;
    if (node.nodeType === Node.TEXT_NODE) {
      const textBefore = (node.textContent ?? '').slice(0, range.startOffset);
      const listMatch = textBefore.match(/(^|\s)(~list)$/i);
      const todoMatch = textBefore.match(/(^|\s)(~to-?do)$/i);

      if (listMatch) {
        e.preventDefault();
        const cmdLen = listMatch[2].length;
        const delRange = document.createRange();
        delRange.setStart(node, range.startOffset - cmdLen);
        delRange.setEnd(node, range.startOffset);
        sel.removeAllRanges();
        sel.addRange(delRange);
        document.execCommand('delete', false);
        document.execCommand('insertOrderedList', false);
        onChanged(editorEl.innerHTML);
        return true;
      }

      if (todoMatch) {
        e.preventDefault();
        const cmdLen = todoMatch[2].length;
        const delRange = document.createRange();
        delRange.setStart(node, range.startOffset - cmdLen);
        delRange.setEnd(node, range.startOffset);
        sel.removeAllRanges();
        sel.addRange(delRange);
        document.execCommand('delete', false);
        insertTodoRowAtCaret();
        onChanged(editorEl.innerHTML);
        return true;
      }
    }
  }

  // 2. Continue checklist automatically when pressing Enter inside a checklist line
  if (e.key === 'Enter' && !e.shiftKey) {
    let block: Node | null = range.startContainer;
    while (block && block !== editorEl && block.nodeType === Node.TEXT_NODE) {
      block = block.parentNode;
    }
    const blockEl = block instanceof HTMLElement && block !== editorEl ? block : null;
    const hasTodoInBlock =
      blockEl?.querySelector('span[data-todo]') !== null ||
      (blockEl === null &&
        range.startContainer.previousSibling instanceof HTMLElement &&
        range.startContainer.previousSibling.hasAttribute('data-todo'));

    if (hasTodoInBlock) {
      const blockText = (blockEl?.textContent ?? '').replace(/[☐☑\u00a0]/g, '').trim();
      if (blockText.length === 0 && blockEl) {
        // Empty checklist item -> exit checklist cleanly
        e.preventDefault();
        blockEl.innerHTML = '<br>';
        onChanged(editorEl.innerHTML);
        return true;
      }
      e.preventDefault();
      document.execCommand(
        'insertHTML',
        false,
        '<div><span data-todo="0" contenteditable="false">☐</span>&nbsp;</div>',
      );
      onChanged(editorEl.innerHTML);
      return true;
    }
  }

  return false;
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
 * - Image paste -> runs native macOS Apple Vision OCR (0 idle RAM) and inserts extracted text/numbers
 * - Text paste -> strips foreign HTML formatting cleanly
 */
export async function handleAntinotePaste(
  e: React.ClipboardEvent<HTMLDivElement>,
  editorEl: HTMLDivElement | null,
  onChanged: (html: string) => void,
) {
  const items = Array.from(e.clipboardData?.items ?? []);
  const imageItem = items.find((item) => item.type.startsWith('image/'));

  if (imageItem) {
    e.preventDefault();
    const blob = imageItem.getAsFile();
    if (!blob) return;
    const toastId = toast.loading('Reading text from image...');
    try {
      const extracted = await ocrPastedImageBlob(blob);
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

  e.preventDefault();
  const plain = e.clipboardData.getData('text/plain');
  document.execCommand('insertText', false, plain);
  if (editorEl) onChanged(editorEl.innerHTML);
}
