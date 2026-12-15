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

  /* Callback-request form (/solicitar-cita/, /en/request-appointment/).
     The thank-you pages carry no analytics tag on purpose (no second GA4 install, no
     reliance on a page view), so success is recorded HERE, once, and only after the
     server confirms it:
       1. The browser's own validation runs first (the submit event only fires if the
          required name/phone fields are valid).
       2. The form is posted with fetch() to its normal action (Netlify Forms handles
          the POST exactly as for a native submit).
       3. ONLY if the response is OK is the GA4 event (data-analytics-submit =
          generate_lead) sent, then the visitor is sent to the thank-you page.
       4. If the request fails, the form stays on screen with an error message and no
          event is sent. Viewing the page, clicking Send with invalid fields, or a failed
          send never counts as a lead.
     The event carries only the form id and page language, never the name or phone the
     visitor typed. A "sending" flag and a disabled button prevent double submits.
     Without fetch/FormData support the form falls back to a normal POST (no event). */
  (function () {
    var form = doc.querySelector("form[data-analytics-submit]");
    if (!form || !window.fetch || !window.FormData || !window.URLSearchParams) return;
    var evt = form.getAttribute("data-analytics-submit");
    var btn = form.querySelector('button[type="submit"]');
    var errorEl = form.querySelector("[data-form-error]");
    var sending = false;
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (sending) return;
      sending = true;
      if (errorEl) errorEl.hidden = true;
      if (btn) btn.disabled = true;
      var action = form.getAttribute("action") || "/";
      fetch(action, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(new FormData(form)).toString()
      }).then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        trackEvent(evt, {
          form_id: form.getAttribute("name") || "",
          language: doc.documentElement.lang || "",
          transport_type: "beacon"
        });
        window.location.assign(action);
      }).catch(function () {
        sending = false;
        if (btn) btn.disabled = false;
        if (errorEl) errorEl.hidden = false;
      });
    });
  })();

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

  /* ---------------------------------------------------------------- internal
     appointment-form preview (private QA route only — see build/content.js
     apptFormDraft). Scoped entirely to [data-appt-form-draft] so it cannot
     run on, or affect, any other page. No values are ever read into a URL,
     storage, or a log — this only toggles field visibility/labels and runs
     native validation on submit. */
  (function () {
    var form = doc.querySelector("[data-appt-form-draft]");
    if (!form) return;
    var es = doc.documentElement.lang === "es";

    var methodSel = form.querySelector("#contact_method");
    var targetInput = form.querySelector("[data-contact-input]");
    var targetLabel = form.querySelector("[data-contact-label]");
    function syncContactField() {
      var isEmail = methodSel.value === "email";
      targetInput.type = isEmail ? "email" : "tel";
      targetInput.placeholder = isEmail
        ? (es ? "Ej.: maria@ejemplo.com" : "e.g. maria@example.com")
        : (es ? "Ej.: (408) 555-0148" : "e.g. (408) 555-0148");
      targetLabel.firstChild.textContent = (isEmail ? (es ? "Correo electrónico" : "Email") : (es ? "Teléfono" : "Phone")) + " ";
    }
    if (methodSel && targetInput && targetLabel) {
      methodSel.addEventListener("change", syncContactField);
      syncContactField();
    }

    var reasonSel = form.querySelector("[data-reason-select]");
    var discomfortField = form.querySelector("[data-discomfort-field]");
    var painReasons = es
      ? ["Dolor de cuello", "Dolor de espalda", "Lesión deportiva", "Accidente automovilístico"]
      : ["Neck pain", "Back pain", "Sports injury", "Car accident"];
    function syncDiscomfortField() {
      var show = painReasons.indexOf(reasonSel.value) !== -1;
      discomfortField.hidden = !show;
    }
    if (reasonSel && discomfortField) {
      reasonSel.addEventListener("change", syncDiscomfortField);
      syncDiscomfortField();
    }

    var successEl = form.querySelector("[data-form-success]");
    var errorEl = form.querySelector("[data-form-error]");
    var previewNote = form.querySelector("[data-form-preview-note]");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (successEl) successEl.hidden = true;
      if (errorEl) errorEl.hidden = true;
      if (!form.checkValidity()) { form.reportValidity(); return; }
      // Intentionally does not show the real success message here: no approved
      // receiving system is connected yet, and claiming success would be false.
      if (previewNote) {
        previewNote.textContent = es
          ? "Los campos son válidos. Nada se envió: la conexión con un sistema aprobado sigue pendiente."
          : "Fields are valid. Nothing was sent: connecting an approved system is still pending.";
      }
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
