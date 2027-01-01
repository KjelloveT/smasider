/* Frødebrett — dei same avsnitta til utklippstavla og Word. */
(function (root) {
  'use strict';
  const FB = root.FB;

  function answerText(question, choices) {
    const key = FB.Hints.answerKey;
    const index = choices ? question.options.findIndex(option => key(option) === key(question.answer)) : -1;
    return (index < 0 ? '' : 'ABCD'[index] + '. ') + question.answer;
  }

  function paragraphs(booklet, { choices, includeKey, hints }) {
    const questions = [booklet.title];
    const answers = [];
    for (const group of booklet.groups) {
      questions.push('', group.title);
      for (const q of group.questions) {
        const prefix = q.number + '. ';
        questions.push(prefix + (q.prompt || '[Bilete: ' + q.alt + ']'));
        if (choices) q.options.forEach((option, i) => questions.push('ABCD'[i] + '. ' + option));
        if (!includeKey) continue;
        answers.push(prefix + answerText(q, choices));
        if (hints && q.preClue) answers.push('Hint før innsats: ' + q.preClue);
        if (hints && q.hint) answers.push('Hint: ' + q.hint);
      }
    }
    return { questions, answers };
  }

  function plain({ questions, answers }) {
    return (answers.length ? [...questions, '', 'Fasit', ...answers] : questions).join('\n');
  }

  async function download(data, title) {
    const zip = new root.JSZip();
    const type = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    const ns = 'http://schemas.openxmlformats.org/';
    zip.file('[Content_Types].xml', `<Types xmlns="${ns}package/2006/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      <Override PartName="/word/document.xml" ContentType="${type}.main+xml"/>
    </Types>`);
    zip.file('_rels/.rels', `<Relationships xmlns="${ns}package/2006/relationships">
      <Relationship Id="rId1" Type="${ns}officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
    </Relationships>`);
    function paragraph(text) {
      const escaped = Vy.escapeHtml(text.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g, ''));
      return '<w:p><w:r><w:t xml:space="preserve">' +
        escaped.replace(/\r\n?|\n/g, '</w:t><w:br/><w:t xml:space="preserve">') + '</w:t></w:r></w:p>';
    }
    const key = data.answers.length
      ? '<w:p><w:pPr><w:pageBreakBefore/></w:pPr><w:r><w:t>Fasit</w:t></w:r></w:p>' + data.answers.map(paragraph).join('')
      : '';
    zip.file('word/document.xml', `<w:document xmlns:w="${ns}wordprocessingml/2006/main"><w:body>
      ${data.questions.map(paragraph).join('')}${key}
      <w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr>
    </w:body></w:document>`);
    Vy.downloadBlob(await zip.generateAsync({ type: 'blob', mimeType: type }), Vy.slug(title, 'quiz') + '.docx');
  }

  FB.BookletText = { paragraphs, plain, download, answerText };
})(window);
