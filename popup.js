
// popup.js
const fileInput = document.getElementById("file");
const opacityInput = document.getElementById("opacity");
const scaleInput = document.getElementById("scale");
const autoScaleCheckbox = document.getElementById("autoScale");
const positionSelect = document.getElementById("position");
const applyBtn = document.getElementById("apply");
const toggleBtn = document.getElementById("toggle");
const resetBtn = document.getElementById("reset");
const removeBtn = document.getElementById("remove");
const arrowUp = document.getElementById("arrow-up");
const arrowDown = document.getElementById("arrow-down");
const arrowLeft = document.getElementById("arrow-left");
const arrowRight = document.getElementById("arrow-right");
const opLabel = document.getElementById("opLabel");
const scaleLabel = document.getElementById("scaleLabel");

let lastDataUrl = null;

opacityInput.addEventListener("input", () => {
  opLabel.textContent = opacityInput.value + "%";
  sendSettings();
});
scaleInput.addEventListener("input", () => {
  scaleLabel.textContent = scaleInput.value + "%";
  sendSettings();
});

autoScaleCheckbox.addEventListener("change", () => {
  if (autoScaleCheckbox.checked) {
    scaleInput.disabled = true;
    scaleLabel.textContent = "Auto";
  } else {
    scaleInput.disabled = false;
    scaleLabel.textContent = scaleInput.value + "%";
  }
  sendSettings();
});

fileInput.addEventListener("change", async () => {
  const f = fileInput.files[0];
  if (!f) return;
  const reader = new FileReader();
  reader.onload = () => {
    lastDataUrl = reader.result;
  };
  reader.readAsDataURL(f);
});

applyBtn.addEventListener("click", async () => {
  if (!lastDataUrl) return alert("Please select a PNG file first.");
  const settings = {
    action: "apply",
    dataUrl: lastDataUrl,
    opacity: Number(opacityInput.value) / 100,
    scale: autoScaleCheckbox.checked ? "auto" : Number(scaleInput.value) / 100,
    position: positionSelect.value
  };
  await sendToTab(settings);
});

toggleBtn.addEventListener("click", async () => {
  await sendToTab({ action: "toggle" });
});

resetBtn.addEventListener("click", async () => {
  await sendToTab({ action: "reset" });
});

removeBtn.addEventListener("click", async () => {
  await sendToTab({ action: "remove" });
});

arrowUp.addEventListener("click", async () => {
  await sendToTab({ action: "nudge", direction: "up", amount: 10 });
});

arrowDown.addEventListener("click", async () => {
  await sendToTab({ action: "nudge", direction: "down", amount: 10 });
});

arrowLeft.addEventListener("click", async () => {
  await sendToTab({ action: "nudge", direction: "left", amount: 10 });
});

arrowRight.addEventListener("click", async () => {
  await sendToTab({ action: "nudge", direction: "right", amount: 10 });
});

// Add keyboard arrow key support in popup
document.addEventListener("keydown", async (e) => {
  // Check if it's an arrow key
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
    e.preventDefault(); // Prevent default scrolling behavior
    
    let direction;
    switch (e.key) {
      case "ArrowUp":
        direction = "up";
        break;
      case "ArrowDown":
        direction = "down";
        break;
      case "ArrowLeft":
        direction = "left";
        break;
      case "ArrowRight":
        direction = "right";
        break;
    }
    
    // Use shift key for larger movements (10px), otherwise small movements (1px)
    const amount = e.shiftKey ? 10 : 1;
    await sendToTab({ action: "nudge", direction: direction, amount: amount });
  }
});

async function sendToTab(msg) {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (!tabs || tabs.length === 0) {
      alert("No active tab found");
      return;
    }

    const tab = tabs[0];
    
    // Check if the tab URL is restricted
    if (tab.url.startsWith('chrome://') || 
        tab.url.startsWith('chrome-extension://') ||
        tab.url.startsWith('edge://') ||
        tab.url.startsWith('about:')) {
      alert("Cannot overlay on this page. Please navigate to a regular website.");
      return;
    }

    // Try to send message
    try {
      await chrome.tabs.sendMessage(tab.id, msg);
    } catch (error) {
      // Content script not loaded, try to inject it
      console.log("Content script not loaded, injecting...");
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ['content.js']
        });
        // Wait a bit for script to initialize
        await new Promise(resolve => setTimeout(resolve, 100));
        // Try sending message again
        await chrome.tabs.sendMessage(tab.id, msg);
      } catch (injectError) {
        console.error("Failed to inject content script:", injectError);
        alert("Please refresh the page and try again.");
      }
    }
  } catch (error) {
    console.error("Error in sendToTab:", error);
    alert("An error occurred. Please try again.");
  }
}

async function sendSettings() {
  // live update while popup open
  if (!lastDataUrl) return;
  await sendToTab({
    action: "update",
    opacity: Number(opacityInput.value) / 100,
    scale: autoScaleCheckbox.checked ? "auto" : Number(scaleInput.value) / 100
  });
}
