(() => {
  const base = new URL('.', document.currentScript.src);
  const mount = document.querySelector('[data-cabinet-sections]');
  const catalog = document.querySelector('#informatics-catalog');
  const requestedExam = new URLSearchParams(location.search).get('exam');
  const exam = (catalog ? requestedExam : mount.dataset.exam) === 'oge' ? 'oge' : 'ege';
  const subject = catalog || (exam === 'oge' && new URLSearchParams(location.search).get('subject') === 'informatics') ? 'informatics' : 'math';
  const names = { ege: 'ЕГЭ', oge: 'ОГЭ', math: 'Математика', informatics: 'Информатика' };

  function sectionUrl(exam, subject) {
    if (subject === 'informatics') return new URL(exam === 'oge' ? 'oge/index.html?subject=informatics' : 'informatics/index.html?exam=ege', base);
    return new URL(exam === 'oge' ? 'oge/index.html' : 'index.html?subject=math', base);
  }

  function sectionLinks(label, keys, selected, href) {
    const group = document.createElement('nav');
    group.className = 'cabinet-section-links';
    group.setAttribute('aria-label', label);
    for (const key of keys) {
      const current = key === selected;
      const item = document.createElement(current ? 'span' : 'a');
      item.textContent = names[key];
      if (current) item.setAttribute('aria-current', 'true');
      else item.href = href(key);
      group.append(item);
    }
    return group;
  }

  const bar = document.createElement('div');
  bar.className = 'cabinet-section-bar';
  bar.append(
    sectionLinks('Экзамен', ['ege', 'oge'], exam, key => sectionUrl(key, subject)),
    sectionLinks('Предмет', ['informatics', 'math'], subject, key => sectionUrl(exam, key)),
  );
  mount.append(bar);

  if (catalog && exam === 'oge') {
    location.replace(sectionUrl(exam, subject));
    return;
  }
  if (catalog) {
    const title = names[exam] + ' · Информатика';
    document.title = title;
    catalog.querySelector('h1').textContent = title;
    const list = catalog.querySelector('ul');
    for (const { number, title } of window.InformaticsCatalog[exam]) {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = new URL('informatics/' + exam + '/' + number + '.html', base);
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = '№ ' + number + ' · ' + title;
      item.append(link);
      list.append(item);
    }
  }
})();
