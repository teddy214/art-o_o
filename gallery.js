// Builds the gallery cards from window.PIECES (defined in pieces.js), then
// adds local-only private pieces from private/pieces.local.js if that file exists.
(function () {
  "use strict";

  var list = document.getElementById("piece-list");

  function addCard(piece, baseDir, isPrivate) {
    var item = document.createElement("li");

    var link = document.createElement("a");
    link.className = "piece-card";
    // Link to index.html explicitly so it also works when opened via file://
    link.href = baseDir + encodeURIComponent(piece.slug) + "/index.html";

    var title = document.createElement("h2");
    title.className = "piece-title";
    title.textContent = piece.title;

    if (isPrivate) {
      var badge = document.createElement("span");
      badge.className = "piece-badge";
      badge.textContent = "private";
      title.appendChild(badge);
    }

    var desc = document.createElement("p");
    desc.className = "piece-desc";
    desc.textContent = piece.description;

    link.appendChild(title);
    link.appendChild(desc);
    item.appendChild(link);
    list.appendChild(item);
  }

  (window.PIECES || []).forEach(function (piece) {
    addCard(piece, "pieces/", false);
  });

  // private/ is git-ignored and only exists on the owner's machine. A plain
  // script tag (not fetch) keeps this working from file:// too; when the file
  // is missing, onerror quietly leaves the public list as it is.
  var script = document.createElement("script");
  script.src = "private/pieces.local.js";
  script.onload = function () {
    (window.PRIVATE_PIECES || []).forEach(function (piece) {
      addCard(piece, "private/", true);
    });
  };
  script.onerror = function () {
    script.remove();
  };
  document.body.appendChild(script);
})();
