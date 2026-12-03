// Locate source paragraphs in rendered text without relying on theme-specific HTML.
export function normalizeParagraph(text) {
    return text.replace(/<\/?xy-dialogue\s*>/gi, '').replace(/[\s\u200b-\u200d\ufeff*_`#~]/g, '');
}

export function attachParagraphButtons(root, paragraphs, onRead) {
    root.querySelectorAll('.cr-paragraph-read').forEach(button => button.remove());
    const doc = root.ownerDocument;
    const walker = doc.createTreeWalker(root, 4); // SHOW_TEXT
    const characters = [];
    const locations = [];
    while (walker.nextNode()) {
        const node = walker.currentNode;
        if (node.parentElement?.closest('script,style,pre,code,button,[hidden],.mes_reasoning,.reasoning')) continue;
        for (let offset = 0; offset < node.data.length; offset++) {
            const character = normalizeParagraph(node.data[offset]);
            if (character) {
                characters.push(character);
                locations.push({ node, offset: offset + 1 });
            }
        }
    }
    const rendered = characters.join('');
    const anchors = [];
    let cursor = 0;
    paragraphs.forEach((paragraph, index) => {
        const needle = normalizeParagraph(paragraph);
        if (!needle) return;
        const start = rendered.indexOf(needle, cursor);
        if (start < 0) return;
        const end = start + needle.length;
        anchors.push({ ...locations[end - 1], index });
        cursor = end;
    });
    // Insert backwards so multiple buttons in one text node keep valid offsets.
    for (const { node, offset, index } of anchors.reverse()) {
        const button = doc.createElement('button');
        button.type = 'button'; button.className = 'cr-paragraph-read';
        button.dataset.paragraph = String(index);
        button.textContent = '▶';
        button.title = `从第 ${index + 1} 段开始朗读后文`;
        button.setAttribute('aria-label', button.title);
        button.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); onRead(index); });
        const range = doc.createRange();
        range.setStart(node, offset); range.collapse(true); range.insertNode(button);
    }
    return anchors.length;
}
