/* Gallery viewer: opens a photo of the grid in the native <dialog> on the same page. Without this script the links open the file. */
(function () {
  "use strict";

  var dialog = document.querySelector("[data-gallery-viewer]");
  if (!dialog || typeof dialog.showModal !== "function") return;

  var image = dialog.querySelector("[data-viewer-image]");
  var caption = dialog.querySelector("[data-viewer-caption]");
  var count = dialog.querySelector("[data-viewer-count]");
  var albumName = dialog.querySelector("[data-viewer-album]");
  var figure = dialog.querySelector(".atlas-viewer-figure");

  var links = [];
  var index = 0;
  var opener = null;

  function show(next) {
    index = (next + links.length) % links.length;
    var link = links[index];
    var thumb = link.querySelector("img");
    var text = link.parentNode.querySelector("figcaption");

    image.src = link.href;
    image.alt = thumb ? thumb.alt : "";
    if (thumb && thumb.getAttribute("width")) {
      image.setAttribute("width", thumb.getAttribute("width"));
      image.setAttribute("height", thumb.getAttribute("height"));
    }
    caption.textContent = text ? text.textContent : "";
    caption.hidden = !text;
    count.textContent = index + 1 + " of " + links.length;

    [index - 1, index + 1].forEach(function (i) {
      if (links.length > 1) new Image().src = links[(i + links.length) % links.length].href;
    });
  }

  function open(link) {
    var album = link.closest("[data-gallery-album]");
    links = Array.prototype.slice.call(album.querySelectorAll("[data-gallery-photo]"));
    albumName.textContent = album.dataset.albumName && album.dataset.albumName !== "Gallery" ? album.dataset.albumName : "";
    dialog.classList.toggle("atlas-viewer--single", links.length < 2);
    opener = link;
    show(links.indexOf(link));
    dialog.showModal();
  }

  document.addEventListener("click", function (event) {
    var link = event.target.closest && event.target.closest("[data-gallery-photo]");
    if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    open(link);
  });

  dialog.addEventListener("click", function (event) {
    var t = event.target;
    if (t.closest("[data-viewer-prev]")) show(index - 1);
    else if (t.closest("[data-viewer-next]")) show(index + 1);
    else if (t.closest("[data-viewer-close]") || t === dialog || t === figure) dialog.close();
  });

  dialog.addEventListener("keydown", function (event) {
    if (links.length < 2) return;
    if (event.key === "ArrowRight") { event.preventDefault(); show(index + 1); }
    else if (event.key === "ArrowLeft") { event.preventDefault(); show(index - 1); }
  });

  dialog.addEventListener("close", function () {
    image.removeAttribute("src");
    if (opener) opener.focus();
  });

  var startX = 0, startY = 0;
  dialog.addEventListener("touchstart", function (event) {
    if (event.touches.length !== 1) return;
    startX = event.touches[0].clientX;
    startY = event.touches[0].clientY;
  }, { passive: true });
  dialog.addEventListener("touchend", function (event) {
    var touch = event.changedTouches[0];
    if (!touch || links.length < 2) return;
    var dx = touch.clientX - startX;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(touch.clientY - startY)) show(index + (dx < 0 ? 1 : -1));
  }, { passive: true });
})();
