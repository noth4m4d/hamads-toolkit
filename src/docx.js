'use strict';
// Word (.docx) export, written from scratch so the extension needs no libraries.
// A .docx is a zip of a few XML files; this builds them from each message's Markdown and zips them
// without compression (Word opens "stored" zips fine).
(() => {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // ---------- Markdown -> WordprocessingML paragraphs ----------
  const run = (text, { bold, italic, code } = {}) =>
    `<w:r>${bold || italic || code ? `<w:rPr>${bold ? '<w:b/>' : ''}${italic ? '<w:i/>' : ''}${code ? '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/><w:shd w:val="clear" w:fill="F1F3F4"/>' : ''}</w:rPr>` : ''}<w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;

  // **bold**, *italic* and `code` inside a line; links keep their text with the URL after it.
  function inline(line) {
    line = line.replace(/!\[[^\]]*\]\(([^)]+)\)/g, '[image: $1]').replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)');
    const out = [];
    const re = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g;
    let last = 0;
    for (const m of line.matchAll(re)) {
      if (m.index > last) out.push(run(line.slice(last, m.index)));
      const t = m[0];
      if (t.startsWith('**')) out.push(run(t.slice(2, -2), { bold: true }));
      else if (t.startsWith('`')) out.push(run(t.slice(1, -1), { code: true }));
      else out.push(run(t.slice(1, -1), { italic: true }));
      last = m.index + t.length;
    }
    if (last < line.length) out.push(run(line.slice(last)));
    return out.join('');
  }

  const para = (content, style, extra = '') => `<w:p>${style || extra ? `<w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ''}${extra}</w:pPr>` : ''}${content}</w:p>`;

  function mdToParagraphs(md) {
    const out = [];
    let inCode = false;
    for (const raw of md.split('\n')) {
      const line = raw.replace(/\s+$/, '');
      if (/^```/.test(line.trim())) {
        inCode = !inCode;
        continue;
      }
      if (inCode) {
        out.push(para(run(line || ' ', { code: true }), 'Code'));
        continue;
      }
      if (!line.trim()) continue;
      let m;
      if ((m = line.match(/^(#{1,6})\s+(.*)$/))) out.push(para(inline(m[2]), `Heading${Math.min(3, m[1].length + 1)}`));
      else if ((m = line.match(/^(\s*)[-*+]\s+(.*)$/))) out.push(para(run('•  ') + inline(m[2]), 'ListParagraph', `<w:ind w:left="${360 + m[1].length * 180}" w:hanging="240"/>`));
      else if ((m = line.match(/^(\s*)(\d+)\.\s+(.*)$/))) out.push(para(run(`${m[2]}. `) + inline(m[3]), 'ListParagraph', `<w:ind w:left="${360 + m[1].length * 180}" w:hanging="300"/>`));
      else if ((m = line.match(/^>\s?(.*)$/))) out.push(para(inline(m[1]), 'Quote'));
      else if (/^(-{3,}|\*{3,})$/.test(line.trim())) out.push(para('', null, '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="CCCCCC"/></w:pBdr>'));
      else if (/^\|.*\|$/.test(line.trim())) {
        if (/^\|\s*-{3}/.test(line.trim())) continue; // table divider row
        out.push(para(inline(line.trim().slice(1, -1).split('|').map((c) => c.trim()).join('    ')), 'Code'));
      } else out.push(para(inline(line)));
    }
    return out.join('');
  }

  function documentXml(chats) {
    const body = chats
      .map((c, i) => {
        const who = (r) => (r === 'user' ? 'You' : c.assistant || 'Gemini');
        return [
          i ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' : '',
          para(run(c.title), 'Title'),
          para(run(`${c.assistant || 'Gemini'} chat · ${PT.fmtDate(c.capturedAt)}${c.url ? ` · ${c.url}` : ''}`), 'Subtitle'),
          ...c.turns.map((t) => para(run(who(t.role)), 'Heading1') + mdToParagraphs(t.md)),
        ].join('');
      })
      .join('');
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  }

  const style = (id, name, rPr = '', pPr = '', based = 'Normal') =>
    `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/>${based ? `<w:basedOn w:val="${based}"/>` : ''}<w:qFormat/>${pPr ? `<w:pPr>${pPr}</w:pPr>` : ''}${rPr ? `<w:rPr>${rPr}</w:rPr>` : ''}</w:style>`;

  const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
${style('Normal', 'Normal', '', '', '')}
${style('Title', 'Title', '<w:sz w:val="44"/>', '<w:spacing w:after="60"/>')}
${style('Subtitle', 'Subtitle', '<w:color w:val="5F6368"/><w:sz w:val="20"/>', '<w:spacing w:after="240"/>')}
${style('Heading1', 'heading 1', '<w:b/><w:color w:val="5F6368"/><w:sz w:val="20"/><w:caps/>', '<w:keepNext/><w:spacing w:before="360" w:after="80"/><w:outlineLvl w:val="0"/>')}
${style('Heading2', 'heading 2', '<w:b/><w:sz w:val="30"/>', '<w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="1"/>')}
${style('Heading3', 'heading 3', '<w:b/><w:sz w:val="26"/>', '<w:keepNext/><w:spacing w:before="200" w:after="60"/><w:outlineLvl w:val="2"/>')}
${style('ListParagraph', 'List Paragraph', '', '<w:spacing w:after="40"/>')}
${style('Quote', 'Quote', '<w:i/><w:color w:val="5F6368"/>', '<w:ind w:left="360"/>')}
${style('Code', 'Code', '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/><w:sz w:val="19"/>', '<w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:shd w:val="clear" w:fill="F6F8FA"/>')}
</w:styles>`;

  const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`;
  const RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;
  const DOC_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;

  // ---------- minimal zip writer (stored, no compression) ----------
  const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc32 = (bytes) => {
    let c = 0xffffffff;
    for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };

  function zip(files) {
    const enc = new TextEncoder();
    const parts = [];
    const central = [];
    let offset = 0;
    for (const [name, text] of files) {
      const nameBytes = enc.encode(name);
      const data = enc.encode(text);
      const crc = crc32(data);
      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true);
      local.setUint16(4, 20, true);
      local.setUint16(6, 0x0800, true); // UTF-8 names
      local.setUint16(8, 0, true); // stored
      local.setUint32(14, crc, true);
      local.setUint32(18, data.length, true);
      local.setUint32(22, data.length, true);
      local.setUint16(26, nameBytes.length, true);
      parts.push(new Uint8Array(local.buffer), nameBytes, data);
      const cd = new DataView(new ArrayBuffer(46));
      cd.setUint32(0, 0x02014b50, true);
      cd.setUint16(4, 20, true);
      cd.setUint16(6, 20, true);
      cd.setUint16(8, 0x0800, true);
      cd.setUint32(16, crc, true);
      cd.setUint32(20, data.length, true);
      cd.setUint32(24, data.length, true);
      cd.setUint16(28, nameBytes.length, true);
      cd.setUint32(42, offset, true);
      central.push(new Uint8Array(cd.buffer), nameBytes);
      offset += 30 + nameBytes.length + data.length;
    }
    const cdSize = central.reduce((n, p) => n + p.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, cdSize, true);
    end.setUint32(16, offset, true);
    return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }

  // One chat or several (bulk export puts each on its own page).
  PT.docx = (chats) =>
    zip([
      ['[Content_Types].xml', CONTENT_TYPES],
      ['_rels/.rels', RELS],
      ['word/_rels/document.xml.rels', DOC_RELS],
      ['word/document.xml', documentXml([].concat(chats))],
      ['word/styles.xml', STYLES],
    ]);
  PT.docx.mdToParagraphs = mdToParagraphs; // for tests
})();
