/* Flowcharts draw themselves once, step by step, when they scroll into view.
   Without JavaScript, or with reduced motion turned on, the chart simply appears whole. */
(function () {
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !("IntersectionObserver" in window)) return;
  var STEP = 340;   // ms between flowchart steps
  var DRAW = 320;   // ms to draw one arrow

  function box(el) { var b = el.getBBox(); return { x: b.x, y: b.y, w: b.width, h: b.height }; }
  function inside(p, b, pad) { return p.x >= b.x - pad && p.x <= b.x + b.w + pad && p.y >= b.y - pad && p.y <= b.y + b.h + pad; }
  function centre(b) { return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; }
  function distTo(p, b) {
    var dx = Math.max(b.x - p.x, 0, p.x - (b.x + b.w)), dy = Math.max(b.y - p.y, 0, p.y - (b.y + b.h));
    return Math.hypot(dx, dy);
  }

  function plan(svg) {
    var shapes = [].slice.call(svg.querySelectorAll("rect, polygon")).filter(function (s) { return !s.closest("marker"); });
    var nodes = shapes.map(function (s) { return { els: [s], b: box(s) }; });
    var arrows = [].slice.call(svg.querySelectorAll("path[marker-end]")).map(function (p) {
      var len = p.getTotalLength();
      return { el: p, len: len, a: p.getPointAtLength(0), z: p.getPointAtLength(len), b: box(p), labels: [] };
    });
    // Text inside a shape belongs to that step; any other text is an arrow label.
    [].slice.call(svg.querySelectorAll("text")).forEach(function (t) {
      var c = centre(box(t));
      var host = nodes.filter(function (n) { return inside(c, n.b, 2); })[0];
      if (host) { host.els.push(t); return; }
      var best = null, bd = Infinity;
      arrows.forEach(function (ar) { var d = distTo(c, ar.b); if (d < bd) { bd = d; best = ar; } });
      if (best) best.labels.push(t);
    });
    function nodeAt(p) {
      var hit = -1, bd = Infinity;
      nodes.forEach(function (n, i) { var d = distTo(p, n.b); if (d < bd) { bd = d; hit = i; } });
      return bd < 20 ? hit : -1;
    }
    // An arrow appears just before the step it points to; a loop back appears after the step it leaves.
    arrows.forEach(function (ar) {
      var from = nodeAt(ar.a), to = nodeAt(ar.z);
      ar.t = (to > from) ? (to - 0.5) : (Math.max(from, 0) + 0.5);
    });
    return { nodes: nodes, arrows: arrows };
  }

  function hide(p) {
    p.nodes.forEach(function (n) { n.els.forEach(function (e) { e.classList.add("fa-hide"); }); });
    p.arrows.forEach(function (ar) {
      ar.marker = ar.el.getAttribute("marker-end");
      ar.el.removeAttribute("marker-end");
      ar.el.style.strokeDasharray = ar.len;
      ar.el.style.strokeDashoffset = ar.len;
      ar.labels.forEach(function (l) { l.classList.add("fa-hide"); });
    });
  }

  function play(p) {
    p.nodes.forEach(function (n, i) {
      setTimeout(function () { n.els.forEach(function (e) { e.classList.add("fa-show"); }); }, i * STEP);
    });
    p.arrows.forEach(function (ar) {
      setTimeout(function () {
        ar.el.style.transition = "stroke-dashoffset " + DRAW + "ms ease-out";
        ar.el.style.strokeDashoffset = 0;
        setTimeout(function () {
          ar.el.setAttribute("marker-end", ar.marker);
          ar.el.style.strokeDasharray = "";
          ar.labels.forEach(function (l) { l.classList.add("fa-show"); });
        }, DRAW);
      }, ar.t * STEP);
    });
  }

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      play(en.target._fa);
    });
  }, { threshold: 0.35 });

  function setup() {
    [].slice.call(document.querySelectorAll("svg.flow")).forEach(function (svg) {
      if (!svg.getClientRects().length) {           // the hidden layout (wide vs. tall)
        return;
      }
      var p = plan(svg);
      svg._fa = p;
      hide(p);
      io.observe(svg);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup); else setup();
  // Printing always shows the whole chart.
  window.addEventListener("beforeprint", function () {
    [].slice.call(document.querySelectorAll(".fa-hide")).forEach(function (e) { e.classList.add("fa-show"); });
    [].slice.call(document.querySelectorAll("svg.flow path")).forEach(function (e) { e.style.strokeDashoffset = 0; e.style.strokeDasharray = ""; });
  });
})();
