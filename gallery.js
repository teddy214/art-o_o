// Builds the gallery cards from window.PIECES (defined in pieces.js).
(function () {
  "use strict";

  var list = document.getElementById("piece-list");
  var pieces = window.PIECES || [];

  pieces.forEach(function (piece) {
    var item = document.createElement("li");

    var link = document.createElement("a");
    link.className = "piece-card";
    // Link to index.html explicitly so it also works when opened via file://
    link.href = "pieces/" + encodeURIComponent(piece.slug) + "/index.html";

    var title = document.createElement("h2");
    title.className = "piece-title";
    title.textContent = piece.title;

    var desc = document.createElement("p");
    desc.className = "piece-desc";
    desc.textContent = piece.description;

    link.appendChild(title);
    link.appendChild(desc);
    item.appendChild(link);
    list.appendChild(item);
  });
})();
