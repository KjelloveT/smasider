/* Frødebrett — dei same avsnitta til utklippstavla og Word. */
(function (root) {
  'use strict';
  const FB = root.FB;

  function answerText(question, choices) {
    const key = FB.Hints.answerKey;
    const index = choices ? question.options.findIndex(option => key(option) === key(question.answer)) : -1;
    return (index < 0 ? '' : 'ABCD'[index] + '. ') + question.answer;
  }

  function paragraphs(booklet, { choices, includeKey, hints, images }) {
    const questions = [booklet.title];
    const answers = [];
    const pictures = new Map();
    for (const group of booklet.groups) {
      questions.push('', group.title);
      for (const q of group.questions) {
        const prefix = q.number + '. ';
        if (images && q.image) pictures.set(questions.length, q);
        questions.push(prefix + (q.prompt || '[Bilete: ' + q.alt + ']'));
        if (choices) q.options.forEach((option, i) => questions.push('ABCD'[i] + '. ' + option));
        if (!includeKey) continue;
        answers.push(prefix + answerText(q, choices));
        if (hints && q.preClue) answers.push('Hint før innsats: ' + q.preClue);
        if (hints && q.hint) answers.push('Hint: ' + q.hint);
      }
    }
    return { questions, answers, pictures };
  }

  function plain({ questions, answers }) {
    return (answers.length ? [...questions, '', 'Fasit', ...answers] : questions).join('\n');
  }

  function caption({ credit }) {
    const byline = [credit?.author, credit?.publisher, credit?.license]
      .filter(value => typeof value === 'string' && value.trim()).map(value => value.trim());
    return byline.length ? (credit.illustration ? 'Illustrasjon: ' : 'Foto: ') + byline.join(' · ') : '';
  }

  async function pictureData(source) {
    let data = FB.Images.isPublished(source) ? (await FB.Images.embedPublished(source)).image : source;
    const image = new Image();
    image.src = data;
    await image.decode();
    const { naturalWidth: width, naturalHeight: height } = image;
    // Word støttar PNG og JPEG på tvers av versjonar.
    if (data.startsWith('data:image/webp;')) {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d').drawImage(image, 0, 0);
      data = canvas.toDataURL('image/png');
    }
    // Maks 8 × 5 cm, med 36 000 EMU per mm.
    const scale = Math.min(80 / width, 50 / height) * 36000;
    return {
      bytes: data.split(',')[1], extension: data.startsWith('data:image/png;') ? 'png' : 'jpeg',
      cx: Math.round(width * scale), cy: Math.round(height * scale)
    };
  }

  const ns = 'http://schemas.openxmlformats.org/';
  function drawing(id, { cx, cy }, alt) {
    return `<w:r><w:drawing><wp:inline>
      <wp:extent cx="${cx}" cy="${cy}"/>
      <wp:docPr id="${id}" name="Bilete ${id}" descr="${xml(alt)}"/>
      <a:graphic><a:graphicData uri="${ns}drawingml/2006/picture"><pic:pic>
        <pic:nvPicPr><pic:cNvPr id="${id}" name="Bilete ${id}"/><pic:cNvPicPr/></pic:nvPicPr>
        <pic:blipFill><a:blip r:embed="rId${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
        <pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>
      </pic:pic></a:graphicData></a:graphic>
    </wp:inline></w:drawing></w:r>`;
  }

  function xml(text) {
    return Vy.escapeHtml(text.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g, ''));
  }

  async function download(data, title) {
    const zip = new root.JSZip();
    const type = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    const relationships = [];
    zip.file('[Content_Types].xml', `<Types xmlns="${ns}package/2006/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      <Default Extension="jpeg" ContentType="image/jpeg"/>
      <Default Extension="png" ContentType="image/png"/>
      <Override PartName="/word/document.xml" ContentType="${type}.main+xml"/>
    </Types>`);
    zip.file('_rels/.rels', `<Relationships xmlns="${ns}package/2006/relationships">
      <Relationship Id="rId1" Type="${ns}officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
    </Relationships>`);
    const keep = '<w:pPr><w:keepNext/></w:pPr>';
    function paragraph(text, properties = '') {
      return '<w:p>' + properties + '<w:r><w:t xml:space="preserve">' +
        xml(text).replace(/\r\n?|\n/g, '</w:t><w:br/><w:t xml:space="preserve">') + '</w:t></w:r></w:p>';
    }

    const body = [];
    let missing = false;
    for (const [index, text] of data.questions.entries()) {
      const q = data.pictures.get(index);
      if (!q) {
        body.push(paragraph(text));
        continue;
      }
      let photo;
      try {
        photo = await pictureData(q.image);
      } catch {
        missing = true;
        body.push(paragraph(text), paragraph('Biletet kunne ikkje lastast.'));
        continue;
      }
      const id = q.number;
      const path = 'media/image' + id + '.' + photo.extension;
      zip.file('word/' + path, photo.bytes, { base64: true });
      relationships.push(`<Relationship Id="rId${id}" Type="${ns}officeDocument/2006/relationships/image" Target="${path}"/>`);
      const credit = caption(q);
      body.push(paragraph(q.prompt ? text : id + '. Sjå på biletet.', keep));
      body.push('<w:p>' + (credit ? keep : '') + drawing(id, photo, q.alt) + '</w:p>');
      if (credit) body.push(paragraph(credit));
    }
    if (relationships.length) {
      zip.file('word/_rels/document.xml.rels', `<Relationships xmlns="${ns}package/2006/relationships">${relationships.join('')}</Relationships>`);
    }
    const key = data.answers.length
      ? '<w:p><w:pPr><w:pageBreakBefore/></w:pPr><w:r><w:t>Fasit</w:t></w:r></w:p>' + data.answers.map(text => paragraph(text)).join('')
      : '';
    zip.file('word/document.xml', `<w:document xmlns:w="${ns}wordprocessingml/2006/main"
      xmlns:wp="${ns}drawingml/2006/wordprocessingDrawing" xmlns:a="${ns}drawingml/2006/main"
      xmlns:pic="${ns}drawingml/2006/picture" xmlns:r="${ns}officeDocument/2006/relationships"><w:body>
      ${body.join('')}${key}
      <w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr>
    </w:body></w:document>`);
    Vy.downloadBlob(await zip.generateAsync({ type: 'blob', mimeType: type }), Vy.slug(title, 'quiz') + '.docx');
    return missing;
  }

  FB.BookletText = { caption, paragraphs, plain, download, answerText };
})(window);
