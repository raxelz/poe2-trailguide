// The card of the listing the mouse is over, in a window of its own beside the price check window (there is more room there than inside it).
// The price check page sends the card's HTML; this page draws it and says how tall it is, so the main process can size and place the window.
(() => {
  const tip = document.getElementById('tip');
  window.api.onPcTip(({ html }) => {
    tip.innerHTML = html;
    requestAnimationFrame(() => window.api.pcTipSize(Math.ceil(tip.getBoundingClientRect().height)));
  });
})();
