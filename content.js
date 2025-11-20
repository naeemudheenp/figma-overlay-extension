
// content.js
// Create overlay container when first message arrives
let overlay = null;
let imgEl = null;
let isVisible = true;
let state = { x: 0, y: 0, scale: 1, opacity: 0.7 };

function createOverlay() {
  if (overlay) return;
  overlay = document.createElement("div");
  overlay.id = "figma-overlay-root";
  Object.assign(overlay.style, {
    position: "fixed",
    top: "0",
    left: "0",
    width: "100%",
    height: "100%",
    pointerEvents: "none",
    zIndex: "2147483647"
  });
  imgEl = document.createElement("img");
  imgEl.id = "figma-overlay-img";
  Object.assign(imgEl.style, {
    position: "absolute",
    left: "0px",
    top: "0px",
    transformOrigin: "top left",
    pointerEvents: "auto",
    cursor: "move",
    userSelect: "none"
  });
  overlay.appendChild(imgEl);
  document.documentElement.appendChild(overlay);

  // dragging
  let dragging = false;
  let startX = 0, startY = 0;
  imgEl.addEventListener("mousedown", (e) => {
    dragging = true;
    startX = e.clientX - state.x;
    startY = e.clientY - state.y;
    e.preventDefault();
  });
  window.addEventListener("mousemove", (e) => {
    if (!dragging) return;
    state.x = e.clientX - startX;
    state.y = e.clientY - startY;
    applyTransform();
  });
  window.addEventListener("mouseup", () => { dragging = false; });

  // keyboard nudges
  window.addEventListener("keydown", (e) => {
    if (!overlay) return;
    // Use shift key for larger movements (10px), otherwise small movements (1px)
    const amount = e.shiftKey ? 10 : 1;
    if (e.key === "ArrowLeft") { state.x -= amount; applyTransform(); }
    if (e.key === "ArrowRight") { state.x += amount; applyTransform(); }
    if (e.key === "ArrowUp") { state.y -= amount; applyTransform(); }
    if (e.key === "ArrowDown") { state.y += amount; applyTransform(); }
    if (e.key === "o" || e.key === "O") { toggleVisibility(); }
  });
}

function applyTransform() {
  if (!imgEl) return;
  imgEl.style.transform = `translate(${state.x}px, ${state.y}px) scale(${state.scale})`;
  imgEl.style.opacity = String(state.opacity);
}

function calculatePosition(position, imgWidth, imgHeight, scale) {
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const scaledWidth = imgWidth * scale;
  const scaledHeight = imgHeight * scale;
  
  let x = 0, y = 0;
  
  switch (position) {
    case 'top-left':
      x = 0;
      y = 0;
      break;
    case 'top-center':
      x = (viewportWidth - scaledWidth) / 2;
      y = 0;
      break;
    case 'top-right':
      x = viewportWidth - scaledWidth;
      y = 0;
      break;
    case 'center-left':
      x = 0;
      y = (viewportHeight - scaledHeight) / 2;
      break;
    case 'center':
      x = (viewportWidth - scaledWidth) / 2;
      y = (viewportHeight - scaledHeight) / 2;
      break;
    case 'center-right':
      x = viewportWidth - scaledWidth;
      y = (viewportHeight - scaledHeight) / 2;
      break;
    case 'bottom-left':
      x = 0;
      y = viewportHeight - scaledHeight;
      break;
    case 'bottom-center':
      x = (viewportWidth - scaledWidth) / 2;
      y = viewportHeight - scaledHeight;
      break;
    case 'bottom-right':
      x = viewportWidth - scaledWidth;
      y = viewportHeight - scaledHeight;
      break;
    default:
      x = 0;
      y = 0;
  }
  
  return { x, y };
}

function calculateAutoScale(imgWidth, imgHeight) {
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  
  // Calculate scale to fit both width and height (with some padding)
  const scaleX = (viewportWidth * 0.95) / imgWidth;
  const scaleY = (viewportHeight * 0.95) / imgHeight;
  
  // Use the smaller scale to ensure it fits in both dimensions
  return Math.min(scaleX, scaleY, 1); // Don't scale up beyond 100%
}

function setImageDataUrl(dataUrl, options = {}) {
  createOverlay();
  imgEl.src = dataUrl;
  imgEl.onload = () => {
    // Handle auto-scale
    if (options.scale === "auto") {
      state.scale = calculateAutoScale(imgEl.naturalWidth, imgEl.naturalHeight);
    } else {
      // default to 1:1 pixel mapping; do not scale to viewport
      state.scale = options.scale || 1;
    }
    
    state.opacity = (options.opacity === undefined) ? 0.7 : options.opacity;
    
    // Calculate position based on position option
    if (options.position) {
      const pos = calculatePosition(options.position, imgEl.naturalWidth, imgEl.naturalHeight, state.scale);
      state.x = pos.x;
      state.y = pos.y;
    } else {
      state.x = options.x || 0;
      state.y = options.y || 0;
    }
    
    // ensure img positioned at top-left
    imgEl.style.left = "0px";
    imgEl.style.top = "0px";
    applyTransform();
  };
}

function removeOverlay() {
  if (overlay) {
    overlay.remove();
    overlay = null;
    imgEl = null;
  }
}

function toggleVisibility() {
  if (!overlay) return;
  isVisible = !isVisible;
  overlay.style.display = isVisible ? "block" : "none";
}

// listen for messages from popup
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === "apply" && msg.dataUrl) {
    setImageDataUrl(msg.dataUrl, { 
      opacity: msg.opacity, 
      scale: msg.scale, 
      position: msg.position 
    });
    sendResponse({ success: true });
  } else if (msg.action === "update") {
    if (msg.opacity !== undefined) state.opacity = msg.opacity;
    if (msg.scale !== undefined) {
      if (msg.scale === "auto" && imgEl) {
        state.scale = calculateAutoScale(imgEl.naturalWidth, imgEl.naturalHeight);
      } else {
        state.scale = msg.scale;
      }
    }
    applyTransform();
    sendResponse({ success: true });
  } else if (msg.action === "nudge") {
    if (!overlay) {
      sendResponse({ success: false, error: "No overlay to nudge" });
      return true;
    }
    const amount = msg.amount || 10;
    switch (msg.direction) {
      case "up":
        state.y -= amount;
        break;
      case "down":
        state.y += amount;
        break;
      case "left":
        state.x -= amount;
        break;
      case "right":
        state.x += amount;
        break;
    }
    applyTransform();
    sendResponse({ success: true });
  } else if (msg.action === "toggle") {
    toggleVisibility();
    sendResponse({ success: true });
  } else if (msg.action === "reset") {
    state = { x: 0, y: 0, scale: 1, opacity: 0.7 };
    applyTransform();
    sendResponse({ success: true });
  } else if (msg.action === "remove") {
    removeOverlay();
    sendResponse({ success: true });
  }
  return true; // Keep the message channel open for async responses
});
