/* CNI Lab site — small progressive enhancements (no dependencies) */
(function () {
  'use strict';

  // --- mobile navigation -------------------------------------------------
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('primary-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }
  // submenu: on touch/narrow screens the parent link opens the sub list first
  Array.prototype.forEach.call(document.querySelectorAll('.has-sub > a'), function (a) {
    a.addEventListener('click', function (e) {
      if (window.matchMedia('(max-width: 960px)').matches) {
        var li = a.parentNode;
        if (!li.classList.contains('is-open')) {
          e.preventDefault();
          li.classList.add('is-open');
        }
      }
    });
  });

  // --- hero keyword network: highlight a word and its links --------------
  var net = document.querySelector('.kwnet');
  if (net) {
    var links = {};   // keyword id -> {edges, node, neighbours}
    var words = {};
    Array.prototype.forEach.call(net.querySelectorAll('.kw'), function (el) {
      var id = el.getAttribute('data-kw');
      words[id] = el;
      links[id] = links[id] || { edges: [], node: null, near: [] };
    });
    Array.prototype.forEach.call(net.querySelectorAll('.kw-e line, .kw-arc path'), function (edge) {
      var a = edge.getAttribute('data-a'), b = edge.getAttribute('data-b');
      if (links[a]) { links[a].edges.push(edge); links[a].near.push(b); }
      if (links[b]) { links[b].edges.push(edge); links[b].near.push(a); }
    });
    Array.prototype.forEach.call(net.querySelectorAll('.kw-n circle'), function (dot) {
      var id = dot.getAttribute('data-n');
      if (links[id]) links[id].node = dot;
    });
    var setHot = function (id, on) {
      var l = links[id];
      if (!l) return;
      l.edges.forEach(function (e) { e.classList.toggle('is-hot', on); });
      if (l.node) l.node.classList.toggle('is-hot', on);
      l.near.forEach(function (n) { if (words[n]) words[n].classList.toggle('is-near', on); });
    };
    Object.keys(words).forEach(function (id) {
      var el = words[id];
      el.addEventListener('mouseenter', function () { setHot(id, true); });
      el.addEventListener('mouseleave', function () { setHot(id, false); });
    });
  }

  // --- publications: category switch ------------------------------------
  var catButtons = document.querySelectorAll('[data-cat-btn]');
  if (catButtons.length) {
    Array.prototype.forEach.call(catButtons, function (btn) {
      btn.addEventListener('click', function () {
        var cat = btn.getAttribute('data-cat-btn');
        Array.prototype.forEach.call(catButtons, function (b) {
          b.classList.toggle('is-on', b === btn);
        });
        Array.prototype.forEach.call(document.querySelectorAll('[data-cat-panel]'), function (p) {
          p.hidden = p.getAttribute('data-cat-panel') !== cat;
        });
        var yearNav = document.getElementById('year-nav');
        if (yearNav) yearNav.hidden = cat !== 'international';
        window.scrollTo({ top: Math.max(0, (document.getElementById('pub-top') || document.body).offsetTop - 120), behavior: 'smooth' });
      });
    });
  }

  // --- news: build the year buttons from the cards -----------------------
  var yearBox = document.querySelector('[data-year-filter]');
  if (yearBox) {
    var years = [];
    Array.prototype.forEach.call(document.querySelectorAll('[data-news-year]'), function (card) {
      var y = card.getAttribute('data-news-year');
      if (y && years.indexOf(y) === -1) years.push(y);
    });
    years.sort(function (a, b) { return b - a; });
    var html = '<button type="button" class="is-on" data-filter="all">All</button>';
    years.forEach(function (y) {
      html += '<button type="button" data-filter="' + y + '">' + y + '</button>';
    });
    yearBox.innerHTML = html;
  }

  // --- news: year filter --------------------------------------------
  var filterButtons = document.querySelectorAll('[data-filter]');
  if (filterButtons.length) {
    Array.prototype.forEach.call(filterButtons, function (btn) {
      btn.addEventListener('click', function () {
        var f = btn.getAttribute('data-filter');
        Array.prototype.forEach.call(filterButtons, function (b) {
          b.classList.toggle('is-on', b === btn);
        });
        Array.prototype.forEach.call(document.querySelectorAll('[data-news-year]'), function (card) {
          var show = f === 'all' || card.getAttribute('data-news-year') === f;
          card.style.display = show ? '' : 'none';
        });
      });
    });
  }
})();

/* lab life slideshow */
document.querySelectorAll('[data-slideshow]').forEach(function(box){
  var slides=[].slice.call(box.querySelectorAll('.slide')),
      dots=[].slice.call(box.querySelectorAll('.sl-dots button')),i=0,timer=null;
  if(slides.length<2) return;
  function show(n){i=(n+slides.length)%slides.length;
    slides.forEach(function(s,k){s.classList.toggle('is-on',k===i);});
    dots.forEach(function(d,k){d.classList.toggle('is-on',k===i);});}
  function play(){stop();timer=setInterval(function(){show(i+1);},5200);}
  function stop(){if(timer){clearInterval(timer);timer=null;}}
  box.querySelector('.sl-next').addEventListener('click',function(){show(i+1);play();});
  box.querySelector('.sl-prev').addEventListener('click',function(){show(i-1);play();});
  dots.forEach(function(d,k){d.addEventListener('click',function(){show(k);play();});});
  box.addEventListener('mouseenter',stop); box.addEventListener('mouseleave',play);
  if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches) play();
});

/* 이미지 우클릭 저장 / 드래그 저장 막기 (로고 등 링크 안의 이미지는 제외) */
document.addEventListener('contextmenu', function (e) {
  var img = e.target && e.target.closest ? e.target.closest('img') : null;
  if (img && !img.closest('a')) e.preventDefault();
});
document.addEventListener('dragstart', function (e) {
  var img = e.target && e.target.closest ? e.target.closest('img') : null;
  if (img) e.preventDefault();
});

/* news: 사진을 누르면 크게 보기 */
(function () {
  var thumbs = document.querySelectorAll('.news-thumb.has-img');
  if (!thumbs.length) return;

  var box = document.createElement('div');
  box.className = 'lb';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.innerHTML =
    '<button type="button" class="lb-close" aria-label="Close">&times;</button>' +
    '<button type="button" class="lb-nav lb-prev" aria-label="Previous photo">' +
      '<svg aria-hidden="true" viewBox="0 0 18 18"><path d="M11 3.5 5.5 9l5.5 5.5"/></svg></button>' +
    '<img alt="">' +
    '<button type="button" class="lb-nav lb-next" aria-label="Next photo">' +
      '<svg aria-hidden="true" viewBox="0 0 18 18"><path d="M7 3.5 12.5 9 7 14.5"/></svg></button>' +
    '<div class="lb-cap"></div>';
  document.body.appendChild(box);

  var pic = box.querySelector('img'),
      cap = box.querySelector('.lb-cap'),
      group = [], at = 0, opener = null;

  function show(n) {
    at = (n + group.length) % group.length;
    pic.src = group[at].src;
    pic.alt = group[at].alt || '';
    cap.textContent = group[at].alt || '';
    box.classList.toggle('has-pair', group.length > 1);
  }
  function open(img) {
    group = [].slice.call(img.closest('.news-thumb').querySelectorAll('img'));
    opener = img;
    show(group.indexOf(img));
    box.classList.add('is-on');
    document.body.style.overflow = 'hidden';
    box.querySelector('.lb-close').focus();
  }
  function close() {
    box.classList.remove('is-on');
    document.body.style.overflow = '';
    pic.removeAttribute('src');
    if (opener) opener.focus();
  }

  Array.prototype.forEach.call(thumbs, function (t) {
    t.addEventListener('click', function (e) {
      if (e.target.tagName === 'IMG') open(e.target);
    });
  });
  box.addEventListener('click', function (e) {
    if (e.target === box || e.target.classList.contains('lb-close')) close();
    else if (e.target.closest('.lb-prev')) show(at - 1);
    else if (e.target.closest('.lb-next')) show(at + 1);
  });
  document.addEventListener('keydown', function (e) {
    if (!box.classList.contains('is-on')) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') show(at - 1);
    else if (e.key === 'ArrowRight') show(at + 1);
  });
})();
