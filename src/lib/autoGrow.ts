// Text boxes grow with their text (index.css: field-sizing: content). For
// browsers without it, this sizes every textarea to its content: on typing,
// on focus, and when the app fills one in (e.g. from a recording).

function fit(el: HTMLTextAreaElement) {
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
}

export function installAutoGrow(doc: Document = document) {
  if (typeof CSS !== 'undefined' && CSS.supports?.('field-sizing', 'content')) return;
  const onEvent = (e: Event) => { if (e.target instanceof HTMLTextAreaElement) fit(e.target); };
  doc.addEventListener('input', onEvent, true);
  doc.addEventListener('focusin', onEvent, true);
  // Values set by the app fire no event: check the text boxes now and then.
  const seen = new WeakMap<HTMLTextAreaElement, string>();
  setInterval(() => {
    doc.querySelectorAll('textarea').forEach((el) => {
      if (seen.get(el) !== el.value) { seen.set(el, el.value); fit(el); }
    });
  }, 400);
}
