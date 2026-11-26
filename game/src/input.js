/* Ridge Runner Rescue — keyboard and mouse input.
   One job: remember which keys are held and which clicks happened. */

var RR = window.RR || (window.RR = {});

RR.Input = (function () {
  var keys = {};
  var justPressed = {};
  var clicks = [];

  // Keys the game owns: keep the page from scrolling while flying.
  var GAME_KEYS = [
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
    'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyR', 'KeyF', 'KeyT', 'KeyM',
    'KeyP', 'Escape', 'Enter', 'Digit1', 'Digit2', 'Digit3',
    'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight'
  ];

  function onKeyDown(e) {
    if (GAME_KEYS.indexOf(e.code) !== -1) e.preventDefault();
    if (!keys[e.code]) justPressed[e.code] = true;
    keys[e.code] = true;
    if (RR.Audio) RR.Audio.unlock();
  }

  function onKeyUp(e) {
    keys[e.code] = false;
  }

  function onMouseDown(e) {
    var rect = RR.Canvas.getBoundingClientRect();
    var x = (e.clientX - rect.left) * (RR.Canvas.width / rect.width);
    var y = (e.clientY - rect.top) * (RR.Canvas.height / rect.height);
    clicks.push({ x: x, y: y });
    if (RR.Audio) RR.Audio.unlock();
  }

  function isDown(code) {
    return !!keys[code];
  }

  // True once, on the frame the key went down.
  function pressed(code) {
    return !!justPressed[code];
  }

  // Oldest unhandled click, or null. Menus call this once per frame.
  function consumeClick() {
    return clicks.length ? clicks.shift() : null;
  }

  function endFrame() {
    justPressed = {};
    clicks.length = 0;
  }

  function attach(canvas) {
    RR.Canvas = canvas;
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('mousedown', onMouseDown);
  }

  return {
    attach: attach,
    isDown: isDown,
    pressed: pressed,
    consumeClick: consumeClick,
    endFrame: endFrame
  };
})();
