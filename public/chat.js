/** Interface du chat, authentification et import de documents texte. */
const loginScreen = document.getElementById("login-screen");
const appScreen = document.getElementById("app-screen");
const loginForm = document.getElementById("login-form");
const passwordInput = document.getElementById("password-input");
const loginButton = document.getElementById("login-button");
const loginError = document.getElementById("login-error");
const logoutButton = document.getElementById("logout-button");

let chatMessages, userInput, sendButton, typingIndicator, fileInput, uploadButton, fileStatus;
let chatHistory = [{ role: "assistant", content: "Bonjour ! Je suis ton assistant IA. Comment puis-je t'aider ?" }];
let isProcessing = false;
let isUploading = false;

function showApp() {
  loginScreen.classList.add("hidden");
  appScreen.classList.remove("hidden");
  chatMessages = document.getElementById("chat-messages");
  userInput = document.getElementById("user-input");
  sendButton = document.getElementById("send-button");
  typingIndicator = document.getElementById("typing-indicator");
  fileInput = document.getElementById("file-input");
  uploadButton = document.getElementById("upload-button");
  fileStatus = document.getElementById("file-status");
  userInput.addEventListener("input", function () {
    this.style.height = "auto";
    this.style.height = this.scrollHeight + "px";
  });
  userInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); sendMessage(); }
  });
  sendButton.addEventListener("click", sendMessage);
  uploadButton.addEventListener("click", uploadSelectedFile);
}

async function checkSession() {
  try {
    const response = await fetch("/api/session", { credentials: "same-origin", cache: "no-store" });
    const result = await response.json();
    if (result.authenticated) showApp();
  } catch (error) {
    loginError.textContent = "Impossible de contacter le serveur. Actualise la page.";
  }
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginButton.disabled = true;
  loginError.textContent = "Vérification…";
  try {
    const response = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ password: passwordInput.value }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Connexion refusée.");
    passwordInput.value = "";
    loginError.textContent = "";
    showApp();
  } catch (error) {
    loginError.textContent = error.message || "Erreur de connexion.";
    passwordInput.select();
  } finally {
    loginButton.disabled = false;
  }
});

logoutButton.addEventListener("click", async () => {
  try { await fetch("/api/logout", { method: "POST", credentials: "same-origin" }); }
  finally { window.location.reload(); }
});

async function uploadSelectedFile() {
  const file = fileInput.files && fileInput.files[0];
  if (!file || isUploading || isProcessing) return;
  if (!file.name.toLowerCase().endsWith(".txt")) {
    fileStatus.textContent = "Pour le moment, sélectionne un fichier .txt.";
    return;
  }
  if (file.size > 2 * 1024 * 1024) {
    fileStatus.textContent = "Le fichier dépasse la limite de 2 Mo.";
    return;
  }
  isUploading = true;
  uploadButton.disabled = true;
  fileStatus.textContent = "Envoi et enregistrement du document…";
  try {
    const form = new FormData();
    form.append("file", file, file.name);
    const response = await fetch("/api/upload", { method: "POST", body: form, credentials: "same-origin" });
    const result = await response.json().catch(() => ({}));
    if (response.status === 401) { window.location.reload(); return; }
    if (!response.ok) throw new Error(result.error || "L'import a échoué.");
    fileStatus.textContent = result.message || "Document enregistré.";
    addMessageToChat("assistant", `Document importé : ${file.name}. Tu peux maintenant me poser des questions sur son contenu.`);
    fileInput.value = "";
  } catch (error) {
    fileStatus.textContent = error.message || "Erreur pendant l'import.";
  } finally {
    isUploading = false;
    uploadButton.disabled = false;
  }
}

async function sendMessage() {
  const message = userInput.value.trim();
  if (!message || isProcessing || isUploading) return;
  isProcessing = true;
  userInput.disabled = true;
  sendButton.disabled = true;
  addMessageToChat("user", message);
  userInput.value = "";
  userInput.style.height = "auto";
  typingIndicator.classList.add("visible");
  chatHistory.push({ role: "user", content: message });
  try {
    const assistantMessageEl = document.createElement("div");
    assistantMessageEl.className = "message assistant-message";
    const assistantTextEl = document.createElement("p");
    assistantMessageEl.appendChild(assistantTextEl);
    chatMessages.appendChild(assistantMessageEl);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ messages: chatHistory }),
    });
    if (response.status === 401) { window.location.reload(); return; }
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || "Impossible d'obtenir une réponse du serveur.");
    }
    if (!response.body) throw new Error("Réponse du serveur vide.");
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let responseText = "";
    let buffer = "";
    let finished = false;
    while (!finished) {
      const { done, value } = await reader.read();
      if (done) finished = true;
      else buffer += decoder.decode(value, { stream: true });
      const parsed = consumeSseEvents(buffer);
      buffer = parsed.buffer;
      for (const data of parsed.events) {
        if (data === "[DONE]") { finished = true; break; }
        try {
          const json = JSON.parse(data);
          const content = typeof json.response === "string" ? json.response : (json.choices?.[0]?.delta?.content || "");
          if (content) {
            responseText += content;
            assistantTextEl.textContent = responseText;
            chatMessages.scrollTop = chatMessages.scrollHeight;
          }
        } catch (error) { console.error("Erreur de lecture du flux :", error); }
      }
    }
    if (responseText) chatHistory.push({ role: "assistant", content: responseText });
  } catch (error) {
    console.error(error);
    addMessageToChat("assistant", error.message || "Une erreur est survenue.");
  } finally {
    typingIndicator.classList.remove("visible");
    isProcessing = false;
    userInput.disabled = false;
    sendButton.disabled = false;
    userInput.focus();
  }
}

function addMessageToChat(role, content) {
  const messageEl = document.createElement("div");
  messageEl.className = `message ${role}-message`;
  const paragraph = document.createElement("p");
  paragraph.textContent = content;
  messageEl.appendChild(paragraph);
  chatMessages.appendChild(messageEl);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function consumeSseEvents(buffer) {
  const normalized = buffer.replace(/\r/g, "");
  const events = [];
  let remaining = normalized;
  let eventEndIndex;
  while ((eventEndIndex = remaining.indexOf("\n\n")) !== -1) {
    const rawEvent = remaining.slice(0, eventEndIndex);
    remaining = remaining.slice(eventEndIndex + 2);
    const dataLines = rawEvent.split("\n").filter(line => line.startsWith("data:")).map(line => line.slice(5).trimStart());
    if (dataLines.length) events.push(dataLines.join("\n"));
  }
  return { events, buffer: remaining };
}

checkSession();
