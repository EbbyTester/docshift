import { inject } from "@vercel/analytics";
import { convertFiles, tools } from "./converter.js";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_FILES = 5;
const MAX_BATCH_SIZE = 25 * 1024 * 1024;

// Initialize Vercel Web Analytics
inject();

const state = {
  selectedTool: tools[2],
  files: [],
  objectUrls: []
};

document.addEventListener("DOMContentLoaded", () => {
  setupTheme();

  const toolGrid = document.querySelector("#toolGrid");
  if (!toolGrid) return;

  setupConverter();
});

function setupTheme() {
  const savedTheme = localStorage.getItem("docshift-theme");
  if (savedTheme) {
    document.documentElement.dataset.theme = savedTheme;
  }

  document.querySelectorAll("#themeToggle").forEach((button) => {
    button.addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      localStorage.setItem("docshift-theme", next);
    });
  });
}

function setupConverter() {
  const toolGrid = document.querySelector("#toolGrid");
  const toolSelect = document.querySelector("#toolSelect");
  const fileInput = document.querySelector("#fileInput");
  const dropZone = document.querySelector("#dropZone");
  const form = document.querySelector("#converterForm");
  const clearButton = document.querySelector("#clearButton");

  tools.forEach((tool) => {
    const option = document.createElement("option");
    option.value = tool.id;
    option.textContent = tool.title;
    toolSelect.append(option);

    const card = document.createElement("button");
    card.className = "tool-card";
    card.type = "button";
    card.dataset.tool = tool.id;
    card.innerHTML = `<strong>${tool.title}</strong><span>${tool.note}</span>`;
    card.addEventListener("click", () => setTool(tool.id));
    toolGrid.append(card);
  });

  toolSelect.addEventListener("change", () => setTool(toolSelect.value));
  fileInput.addEventListener("change", () => receiveFiles([...fileInput.files]));
  clearButton.addEventListener("click", clearWorkspace);

  ["dragenter", "dragover"].forEach((eventName) => {
    dropZone.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropZone.classList.add("dragging");
    });
  });

  ["dragleave", "drop"].forEach((eventName) => {
    dropZone.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropZone.classList.remove("dragging");
    });
  });

  dropZone.addEventListener("drop", (event) => {
    receiveFiles([...event.dataTransfer.files]);
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    await runConversion();
  });

  setTool(state.selectedTool.id);
  renderFiles();
}

function setTool(toolId) {
  state.selectedTool = tools.find((tool) => tool.id === toolId) || tools[0];
  document.querySelector("#toolSelect").value = state.selectedTool.id;
  document.querySelector("#fileInput").accept = state.selectedTool.accept;
  document.querySelector("#fileInput").multiple = state.selectedTool.multiple;
  document.querySelector("#activeToolTitle").textContent = state.selectedTool.title;
  document.querySelector("#activeToolType").textContent = state.selectedTool.type;
  document.querySelector("#pageOptions").hidden = state.selectedTool.id !== "extract-pdf";

  document.querySelectorAll(".tool-card").forEach((card) => {
    card.classList.toggle("active", card.dataset.tool === state.selectedTool.id);
  });

  state.files = [];
  document.querySelector("#fileInput").value = "";
  renderFiles();
  setProgress(0, "Ready");
}

function receiveFiles(files) {
  if (files.length > MAX_FILES) {
    state.files = [];
    renderFiles();
    showMessage("A batch can include at most 5 files.", "error");
    return;
  }

  const accepted = state.selectedTool.multiple ? files.slice(0, MAX_FILES) : files.slice(0, 1);
  const validation = validateFiles(accepted);
  if (validation) {
    state.files = [];
    renderFiles();
    showMessage(validation, "error");
  } else {
    state.files = accepted;
    setProgress(0, "Ready");
    renderFiles();
  }
}

function validateFiles(files) {
  if (!files.length) return "Choose at least one file.";
  if (files.length > MAX_FILES) return "A batch can include at most 5 files.";
  if (files.some((file) => file.size > MAX_FILE_SIZE)) return "Each file must be 10 MB or smaller.";

  const total = files.reduce((sum, file) => sum + file.size, 0);
  if (total > MAX_BATCH_SIZE) return "The total batch size must be 25 MB or smaller.";

  return "";
}

async function runConversion() {
  const validation = validateFiles(state.files);
  if (validation) {
    showMessage(validation, "error");
    return;
  }

  try {
    setProgress(5, "Starting");
    const results = await convertFiles(
      state.selectedTool.id,
      state.files,
      { pageRanges: document.querySelector("#pageRanges").value },
      setProgress
    );
    setProgress(100, "Complete");
    addDownloads(results);
    showMessage("Conversion finished locally in your browser.", "success");
  } catch (error) {
    console.error(error);
    setProgress(0, "Failed");
    showMessage(error.message || "Conversion failed. Try another file.", "error");
  }
}

function renderFiles() {
  const fileList = document.querySelector("#fileList");
  if (!fileList) return;

  if (!state.files.length) {
    fileList.innerHTML = "";
    return;
  }

  fileList.replaceChildren(...state.files.map((file) => {
    const item = document.createElement("div");
    item.className = "file-item";
    item.innerHTML = `<strong>${escapeHtml(file.name)}</strong><span>${formatBytes(file.size)}</span>`;
    return item;
  }));
}

function addDownloads(results) {
  const downloadList = document.querySelector("#downloadList");
  downloadList.innerHTML = "";

  results.forEach((result) => {
    const url = URL.createObjectURL(result.blob);
    state.objectUrls.push(url);

    const item = document.createElement("div");
    item.className = "download-item";
    item.innerHTML = `<div><strong>${escapeHtml(result.filename)}</strong><br><span>${formatBytes(result.blob.size)}</span></div>`;
    const link = document.createElement("a");
    link.href = url;
    link.download = result.filename;
    link.textContent = "Download";
    item.append(link);
    downloadList.append(item);
  });
}

function clearWorkspace() {
  state.files = [];
  document.querySelector("#fileInput").value = "";
  document.querySelector("#pageRanges").value = "";
  document.querySelector("#downloadList").innerHTML = '<p class="empty-state">Converted documents will appear here.</p>';
  state.objectUrls.forEach((url) => URL.revokeObjectURL(url));
  state.objectUrls = [];
  renderFiles();
  setProgress(0, "Ready");
}

function setProgress(percent, label) {
  document.querySelector("#progressFill").style.width = `${percent}%`;
  document.querySelector("#progressValue").textContent = `${percent}%`;
  document.querySelector("#progressLabel").textContent = label;
}

function showMessage(text, type) {
  const fileList = document.querySelector("#fileList");
  const message = document.createElement("div");
  message.className = `message ${type}`;
  message.textContent = text;
  fileList.prepend(message);
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;"
  })[char]);
}
