// The card of the listing the mouse is over, in a window of its own beside the price check window (there is more room there than inside it).
// The price check page sends the card's HTML; this page draws it and says how tall it is, so the main process can size and place the window.
// (Not waiting for a frame to be drawn: a window that has not been shown yet draws none, and the card is what would show it.)
(() => {
  const tip = document.getElementById('tip');
  const say = () => window.api.pcTipSize(Math.ceil(tip.getBoundingClientRect().height));
  window.api.onPcTip(({ html }) => {
    tip.innerHTML = html;
    say();
    for (const img of tip.querySelectorAll('img')) if (!img.complete) img.addEventListener('load', say, { once: true }); // a picture that arrives later may change the height
  });
})();
