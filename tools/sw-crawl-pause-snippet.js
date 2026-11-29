/* ---------------------------------------------------------------------
   This code is NOT part of this site and nothing here loads it. It is a
   copy of the listener that now lives at the bottom of index.html in
   the OTHER repository -- github.com/NivedhGovil/SW-Crawl -- kept here
   so the reason the pause button works is written down next to the
   button.

   WHY IT EXISTS
   The Software page runs SW-Crawl in a frame, with a control above it.
   Because SW-Crawl is served from its own origin, this site cannot
   reach into the frame to stop the animation: contentDocument comes
   back null and reading styleSheets throws a SecurityError. The one
   channel left open is postMessage, and that only works if the page
   inside the frame is listening. This is that listener.

   The control pings the frame on load. Because SW-Crawl answers, the
   button reads "Pause the crawl" and freezes it in place. If that
   deploy is ever rolled back the ping goes unanswered, and the button
   falls back to "Stop the crawl", which unloads the frame instead --
   so the page stays honest either way.

   If this ever needs restoring, paste the code below at the end of
   SW-Crawl's index.html inside a <script> tag. It answers only messages
   that name the app, replies only to the origin that asked, and does
   nothing but start and stop an animation.
   ------------------------------------------------------------------ */

addEventListener('message', function (event) {
  var data = event.data;
  if (!data || data.app !== 'sw-crawl') return;

  var crawl = document.querySelector('.crawl');
  if (!crawl) return;

  if (data.action === 'ping') {
    /* "Yes, I am listening." This is what turns Stop into Pause. */
    event.source.postMessage({ app: 'sw-crawl', action: 'pong' }, event.origin);
    return;
  }

  if (data.action === 'pause') crawl.style.animationPlayState = 'paused';
  if (data.action === 'play') crawl.style.animationPlayState = 'running';

  event.source.postMessage({
    app: 'sw-crawl',
    action: 'state',
    paused: crawl.style.animationPlayState === 'paused'
  }, event.origin);
});
