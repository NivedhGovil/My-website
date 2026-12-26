/* A GLSL study behind the head of each section.
 *
 * The shaders come from gokayfem/glsl-studies (MIT; the licence and the
 * third-party notices sit beside them in assets/shaders/). Their own
 * contract, from that project's README: draw a full-screen triangle,
 * set uResolution to the framebuffer size and uTime to elapsed seconds
 * modulo three, since every study loops over three seconds. uOpen runs
 * 0 to 1, uLightMode 0 to 3 (studio, neutral, grazing, backlit),
 * uCamMode 0 to 1 (hero, macro). A still frame is uTime = 1.2.
 *
 * These are research studies, not web backdrops, and they are not cheap.
 * Measured on this project's software renderer the spread across the
 * collections ran from 4ms to seven seconds a frame, so the ones used
 * here were chosen for cost as well as subject, and everything below is
 * about not spending more than the page can afford:
 *
 *   - nothing runs below 760px, where the device is most likely a phone
 *     and least likely to have the GPU for it;
 *   - the buffer is capped well under device pixels, and never scaled
 *     by devicePixelRatio;
 *   - a study is fetched and compiled only when its band is near view;
 *   - the loop stops when the band leaves the screen or the tab is
 *     hidden;
 *   - prefers-reduced-motion gets one still frame and no loop;
 *   - and if the frames turn out to be slow on this machine anyway, the
 *     loop gives up and keeps the last frame as a still. A pretty
 *     backdrop is not worth a janky page.
 */
(function () {
  'use strict';

  var LOOP = 3;            // seconds; every study repeats over three
  var STILL = 1.2;         // the still frame the project documents
  var MIN_WIDTH = 760;     // below this, no canvas at all
  var MAX_PIXELS = 620000; // buffer ceiling, about 1200x520
  /* These studies frame one object in the middle of the picture, sized
     against the SHORTER side of the viewport. Drawn straight into a
     band three or four times wider than it is tall, that leaves the
     subject small in the middle with a great deal of empty backdrop
     around it -- which is exactly how it looked. So the buffer is drawn
     at a squarer shape than the band, where the object is large, and
     the canvas is then covered over the band and cropped left and
     right. No shader was edited and no uniform was lied to. */
  var RENDER_ASPECT = 1.6;
  var BUDGET = 34;         // ms between frames before this is too slow
  var SAMPLES = 30;        // frames to watch before judging

  var LIGHTS = ['Studio', 'Neutral', 'Grazing', 'Backlit'];
  var VIEWS = ['Hero', 'Macro'];

  function supported() {
    if (!window.WebGL2RenderingContext) return false;
    try {
      var c = document.createElement('canvas');
      return !!c.getContext('webgl2');
    } catch (e) { return false; }
  }

  function Band(root) {
    this.root = root;
    this.name = root.getAttribute('data-shader');
    this.canvas = root.querySelector('canvas');
    this.started = false;
    this.running = false;
    this.frames = [];
    this.gave_up = false;
    this.open = 0.5;
    this.light = 0;
    this.view = 0;
    this.paused = false;
    this.t0 = 0;
    this.still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  Band.prototype.load = function () {
    if (this.started) return;
    this.started = true;
    var self = this;
    fetch('assets/shaders/' + this.name + '.glsl')
      .then(function (r) {
        if (!r.ok) throw Error('HTTP ' + r.status);
        return r.text();
      })
      .then(function (src) { self.compile(src); })
      .catch(function () { self.fail(); });
  };

  /* Nothing on the page depends on this working, so a failure just
     leaves the band as the plain panel it already is. */
  Band.prototype.fail = function () {
    this.root.setAttribute('data-shader-state', 'off');
    if (this.canvas) this.canvas.remove();
  };

  Band.prototype.compile = function (src) {
    var gl = this.canvas.getContext('webgl2', {
      antialias: false, depth: false, stencil: false,
      alpha: false, powerPreference: 'low-power'
    });
    if (!gl) return this.fail();
    this.gl = gl;

    function shader(type, source) {
      var s = gl.createShader(type);
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        var log = gl.getShaderInfoLog(s);
        gl.deleteShader(s);
        throw Error(log);
      }
      return s;
    }

    try {
      // No attributes and no buffers: one triangle larger than the
      // screen, built from gl_VertexID, as the project's own renderer
      // does.
      var vs = shader(gl.VERTEX_SHADER,
        '#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}');
      var fs = shader(gl.FRAGMENT_SHADER, src);
      var p = gl.createProgram();
      gl.attachShader(p, vs);
      gl.attachShader(p, fs);
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
      gl.useProgram(p);
      this.program = p;
    } catch (e) { return this.fail(); }

    this.uniforms = {};
    var count = gl.getProgramParameter(this.program, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < count; i++) {
      var info = gl.getActiveUniform(this.program, i);
      this.uniforms[info.name] = {
        type: info.type,
        loc: gl.getUniformLocation(this.program, info.name)
      };
    }

    this.root.setAttribute('data-shader-state', 'on');
    this.controls();
    this.resize();
    this.t0 = performance.now();
    if (this.still) this.draw(STILL);
    else this.start();
  };

  /* While the loop runs, the next frame picks up any change by itself.
     While it is not running -- paused, a still, or given up -- nothing
     would repaint, so turning the light or moving the pointer appeared
     to do nothing at all. */
  Band.prototype.repaint = function () {
    if (!this.running && this.gl) this.draw(this.time == null ? STILL : this.time);
  };

  Band.prototype.set = function (name, value) {
    var u = this.uniforms[name];
    if (!u) return;
    var gl = this.gl;
    if (u.type === gl.FLOAT_VEC2) gl.uniform2fv(u.loc, value);
    else if (u.type === gl.FLOAT_VEC3) gl.uniform3fv(u.loc, value);
    else if (u.type === gl.FLOAT) gl.uniform1f(u.loc, value);
    else gl.uniform1i(u.loc, value);
  };

  Band.prototype.resize = function () {
    var rect = this.root.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    // Deliberately not devicePixelRatio. On a 2x screen that would be
    // four times the work for a soft, slow-moving image where nobody is
    // counting pixels.
    var w = Math.round(rect.width);
    // Not the band's own height: the shape the study is drawn at.
    var h = Math.max(2, Math.round(w / RENDER_ASPECT));
    var scale = Math.min(1, Math.sqrt(MAX_PIXELS / (w * h)));
    w = Math.max(2, Math.round(w * scale));
    h = Math.max(2, Math.round(h * scale));
    if (w === this.w && h === this.h) return;
    this.w = this.canvas.width = w;
    this.h = this.canvas.height = h;
    this.gl.viewport(0, 0, w, h);
  };

  Band.prototype.draw = function (time) {
    var gl = this.gl;
    this.time = time;
    this.set('uResolution', [this.w, this.h]);
    this.set('uTime', time);
    this.set('uOpen', this.open);
    this.set('uLightMode', this.light);
    this.set('uCamMode', this.view);
    this.set('uLoop', 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  Band.prototype.start = function () {
    if (this.running || this.still || this.gave_up || this.paused) return;
    this.running = true;
    this.frames = [];
    var self = this;
    var last = 0;
    var tick = function (now) {
      if (!self.running) return;
      self.resize();
      self.draw(((now - self.t0) / 1000) % LOOP);
      // What this costs cannot be timed around the draw call: drawArrays
      // only queues work and returns, so timing it measured nothing and
      // the guard never fired even on a software renderer. The honest
      // signal is how far apart the frames actually land. Readback would
      // measure the GPU directly but stalls the pipeline every frame,
      // which is the very thing being avoided.
      if (!self.gave_up && last && self.frames.length < SAMPLES) {
        self.frames.push(now - last);
        if (self.frames.length === SAMPLES) {
          // Skip the first few: they carry shader warm-up and the first
          // layout, and are slow on machines that cope fine afterwards.
          var warm = self.frames.slice(6).sort(function (a, b) { return a - b; });
          if (warm[warm.length >> 1] > BUDGET) self.surrender();
        }
      }
      last = now;
      self.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  };

  Band.prototype.stop = function () {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
  };

  /* Too slow here: keep the picture, drop the motion, and say so rather
     than leaving a dead control sitting there. */
  Band.prototype.surrender = function () {
    this.gave_up = true;
    this.stop();
    this.root.setAttribute('data-shader-state', 'still');
    if (this.playBtn) this.playBtn.remove();
    if (this.note) this.note.textContent = 'Shown as a still: this device was taking too long to draw it.';
  };

  Band.prototype.controls = function () {
    var self = this;
    var bar = this.root.querySelector('[data-shader-controls]');
    if (!bar) return;
    this.note = this.root.querySelector('[data-shader-note]');

    function button(label, onClick) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'sh-btn';
      b.textContent = label;
      b.addEventListener('click', onClick);
      bar.appendChild(b);
      return b;
    }

    if (!this.still) {
      this.playBtn = button('Pause', function () {
        self.paused = !self.paused;
        this.textContent = self.paused ? 'Play' : 'Pause';
        this.setAttribute('aria-pressed', String(self.paused));
        if (self.paused) self.stop();
        else { self.t0 = performance.now() - (self.held || 0); self.start(); }
      });
      this.playBtn.setAttribute('aria-pressed', 'false');
    }

    if (this.uniforms.uLightMode) {
      var lb = button('Light: ' + LIGHTS[0], function () {
        self.light = (self.light + 1) % LIGHTS.length;
        this.textContent = 'Light: ' + LIGHTS[self.light];
        self.repaint();
      });
      lb.title = 'Studio, neutral, grazing or backlit';
    }

    if (this.uniforms.uCamMode) {
      button('View: ' + VIEWS[0], function () {
        self.view = (self.view + 1) % VIEWS.length;
        this.textContent = 'View: ' + VIEWS[self.view];
        self.repaint();
      });
    }

    // Pointing across the band opens the thing it is drawing: the fold
    // opens, the cam turns over, the brush lifts. Only where the study
    // has the uniform, so the hint is not a lie.
    if (this.uniforms.uOpen) {
      this.root.setAttribute('data-shader-open', 'yes');
      this.root.addEventListener('pointermove', function (e) {
        var r = self.root.getBoundingClientRect();
        self.open = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
        self.repaint();
      });
    }
  };

  function init() {
    var bands = [].slice.call(document.querySelectorAll('[data-shader]'));
    if (!bands.length) return;

    if (!supported() || window.innerWidth < MIN_WIDTH) {
      bands.forEach(function (b) {
        b.setAttribute('data-shader-state', 'off');
        var c = b.querySelector('canvas');
        if (c) c.remove();
      });
      return;
    }

    var made = bands.map(function (el) { return new Band(el); });

    var near = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var band = made[bands.indexOf(e.target)];
        if (!band) return;
        if (e.isIntersecting) { band.load(); }
      });
    }, { rootMargin: '200px' });

    var seen = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var band = made[bands.indexOf(e.target)];
        if (!band || !band.gl) return;
        if (e.isIntersecting) band.start();
        else band.stop();
      });
    }, { threshold: 0 });

    bands.forEach(function (el) { near.observe(el); seen.observe(el); });

    document.addEventListener('visibilitychange', function () {
      made.forEach(function (b) {
        if (!b.gl) return;
        if (document.hidden) b.stop();
        else if (b.root.getBoundingClientRect().top < window.innerHeight) b.start();
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else { init(); }
})();
