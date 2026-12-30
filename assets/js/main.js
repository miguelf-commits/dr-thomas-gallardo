/* Gallardo Chiropractic, vanilla JS (Round 3).
   No frameworks. Progressive enhancement only. */
(function () {
  "use strict";

  var doc = document;

  /* ---------------------------------------------------------------- analytics shim
     No-ops until a GA4 (or other) tag is added in <head>. Wire real events by
     leaving gtag/dataLayer defined; this just forwards data-analytics clicks. */
  function trackEvent(name, params) {
    try {
      if (typeof window.gtag === "function") window.gtag("event", name, params || {});
      else if (Array.isArray(window.dataLayer)) window.dataLayer.push(Object.assign({ event: name }, params || {}));
    } catch (e) { /* ignore */ }
  }
  doc.addEventListener("click", function (e) {
    var el = e.target.closest("[data-analytics]");
    if (el) trackEvent(el.getAttribute("data-analytics"), { link_url: el.getAttribute("href") || "" });
  });

  doc.querySelectorAll("video[data-video-event]").forEach(function (video) {
    var kind = video.getAttribute("data-video-event");
    var playButton = video.parentElement.querySelector(".video-section__play");
    var started = false;

    if (playButton) {
      video.controls = false;
      playButton.hidden = false;
      playButton.addEventListener("click", function () {
        video.play().catch(function () {
          video.controls = true;
        });
      });
    }

    video.addEventListener("playing", function () {
      if (playButton && !playButton.hidden) {
        video.controls = true;
        if (doc.activeElement === playButton) video.focus({ preventScroll: true });
        playButton.hidden = true;
      }
      if (started) return;
      started = true;
      trackEvent(kind + "_video_play");
    });

    video.addEventListener("ended", function () {
      if (!started) return;
      started = false;
      trackEvent(kind + "_video_complete");
    });
  });

  /* ---------------------------------------------------------------- mobile nav toggle */
  var toggle = doc.querySelector(".nav-toggle");
  var nav = doc.getElementById("primary-nav");
  if (toggle && nav) {
    var setNav = function (open) {
      nav.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      if (!open) closeAllDropdowns();
    };
    toggle.addEventListener("click", function () { setNav(!nav.classList.contains("is-open")); });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) setNav(false);
    });
    doc.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) { setNav(false); toggle.focus(); }
    });
    var mq = window.matchMedia("(min-width: 900px)");
    (mq.addEventListener ? mq.addEventListener.bind(mq, "change") : mq.addListener.bind(mq))(function () {
      if (mq.matches) { setNav(false); }
    });
  }

  /* ---------------------------------------------------------------- dropdown menus */
  var dropdowns = Array.prototype.slice.call(doc.querySelectorAll(".has-dropdown"));
  function closeAllDropdowns(except) {
    dropdowns.forEach(function (d) {
      if (d === except) return;
      d.classList.remove("is-open");
      var b = d.querySelector(".nav-dropdown__btn");
      if (b) b.setAttribute("aria-expanded", "false");
    });
  }
  dropdowns.forEach(function (d) {
    var btn = d.querySelector(".nav-dropdown__btn");
    if (!btn) return;
    btn.addEventListener("click", function () {
      var open = !d.classList.contains("is-open");
      closeAllDropdowns(d);
      d.classList.toggle("is-open", open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
  });
  doc.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      var open = doc.querySelector(".has-dropdown.is-open");
      if (open) { closeAllDropdowns(); var b = open.querySelector(".nav-dropdown__btn"); if (b) b.focus(); }
    }
  });
  doc.addEventListener("click", function (e) {
    if (!e.target.closest(".has-dropdown")) closeAllDropdowns();
  });

  /* ---------------------------------------------------------------- footer year */
  var yr = doc.querySelector("[data-current-year]");
  if (yr) yr.textContent = new Date().getFullYear();

  /* ---------------------------------------------------------------- image lightbox
     Click-to-expand for equipment photos and the clinic gallery. Vanilla, no lib.
     Close on backdrop click / Escape / close button; focus is trapped on the close
     button while open and restored to the trigger on close. */
  (function () {
    var triggers = doc.querySelectorAll("[data-zoom]");
    if (!triggers.length) return;

    var box, imgEl, closeBtn, lastFocus;

    function build() {
      box = doc.createElement("div");
      box.className = "lightbox";
      box.setAttribute("role", "dialog");
      box.setAttribute("aria-modal", "true");
      box.setAttribute("aria-label", doc.documentElement.lang === "es" ? "Imagen ampliada" : "Expanded image");
      box.innerHTML =
        '<button type="button" class="lightbox__close" aria-label="' +
        (doc.documentElement.lang === "es" ? "Cerrar" : "Close") + '">×</button>' +
        '<img class="lightbox__img" alt="">';
      imgEl = box.querySelector(".lightbox__img");
      closeBtn = box.querySelector(".lightbox__close");
      doc.body.appendChild(box);

      box.addEventListener("click", function (e) { if (e.target === box) close(); });
      closeBtn.addEventListener("click", close);
      doc.addEventListener("keydown", function (e) {
        if (!box.classList.contains("is-open")) return;
        if (e.key === "Escape") close();
        if (e.key === "Tab") { e.preventDefault(); closeBtn.focus(); }
      });
    }

    function open(src, alt) {
      if (!box) build();
      lastFocus = doc.activeElement;
      imgEl.src = src;
      imgEl.alt = alt || "";
      doc.body.classList.add("lightbox-open");
      box.classList.add("is-open");
      closeBtn.focus();
    }
    function close() {
      if (!box) return;
      box.classList.remove("is-open");
      doc.body.classList.remove("lightbox-open");
      imgEl.removeAttribute("src");
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }

    triggers.forEach(function (t) {
      t.addEventListener("click", function () {
        var img = t.querySelector("img");
        open(t.getAttribute("data-zoom"), img ? img.alt : "");
      });
    });
  })();

  /* ---------------------------------------------------------------- reveal on scroll */
  var revealables = doc.querySelectorAll(".reveal");
  if (revealables.length && "IntersectionObserver" in window &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    doc.documentElement.classList.add("js-reveal");
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("is-visible"); io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    revealables.forEach(function (el) { io.observe(el); });
  }
})();
