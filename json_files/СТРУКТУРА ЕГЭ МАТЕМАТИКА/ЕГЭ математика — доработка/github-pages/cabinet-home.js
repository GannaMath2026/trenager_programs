(() => {
  const mount = document.querySelector('#main');
  if (!mount || location.hash || new URLSearchParams(location.search).has('subject')) return;

  const sections = [
    { title: 'ОГЭ', subjects: [
      ['Математика', 'oge/index.html'],
      ['Информатика', 'oge/index.html?subject=informatics'],
    ] },
    { title: 'ЕГЭ', subjects: [
      ['Математика', 'index.html?subject=math'],
      ['Информатика', 'informatics/index.html?exam=ege'],
    ] },
  ];
  document.title = 'Учебный кабинет';
  document.documentElement.dataset.cabinetHome = 'true';
  document.querySelector('[data-cabinet-sections]')?.remove();
  document.querySelector('#head').innerHTML =
    '<div class="top"><div class="brand"><span class="brand-mark">∑</span><b>Учебный кабинет</b></div></div>';
  mount.innerHTML = '<section class="page-title"><h1>Выберите экзамен и предмет</h1></section>' +
    sections.map(({ title, subjects }) => '<section class="catalog-part"><h2>' + title + '</h2><div class="number-grid">' +
      subjects.map(([subject, href]) => '<article class="number-card"><a href="' + href +
        '"><span class="number-mark">' + title + '</span><h2>' + subject + '</h2></a></article>').join('') +
      '</div></section>').join('');
  mount.setAttribute('aria-busy', 'false');
})();
