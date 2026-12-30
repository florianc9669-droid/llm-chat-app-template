// Ajoute au chat : envoi de fichiers et dictée vocale.
(() => {
  const input = document.getElementById("user-input");
  if (!input) return console.error("Zone de saisie introuvable");

  const bar = document.createElement("div");
  bar.style.cssText = "display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:6px 0";
  const status = document.createElement("span");
  status.setAttribute("role", "status");

  const button = (label, action) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.style.cssText = "padding:8px 12px;font-size:1rem;width:auto";
    b.onclick = action;
    bar.appendChild(b);
    return b;
  };

  /* Fichiers */
  const picker = document.createElement("input");
  picker.type = "file";
  picker.hidden = true;
  const attach = button("📎 Fichier", () => picker.click());
  picker.onchange = async () => {
    const file = picker.files[0];
    if (!file) return;
    attach.disabled = true;
    status.textContent = "Envoi de " + file.name + "…";
    try {
      const data = new FormData();
      data.append("file", file);
      const r = await fetch("/api/upload", { method: "POST", body: data });
      if (r.status === 401) status.textContent = "Connectez-vous d'abord : ouvrez /api/login";
      else status.textContent = (await r.json()).message;
    } catch (error) {
      status.textContent = "Envoi impossible : " + error.message;
    }
    attach.disabled = false;
    picker.value = "";
  };

  /* Dictée */
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let listening = null;
  const mic = button("🎤 Dicter", () => {
    if (listening) return listening.stop();
    if (!Recognition) {
      status.textContent = "Dictée non disponible dans ce navigateur : utilisez Chrome.";
      return;
    }
    const rec = new Recognition();
    rec.lang = "fr-FR";
    rec.interimResults = true;
    rec.continuous = false;
    const start = input.value ? input.value.trim() + " " : "";
    rec.onresult = e => {
      input.value = start + Array.from(e.results, r => r[0].transcript).join("");
      input.dispatchEvent(new Event("input"));
    };
    rec.onerror = e => {
      status.textContent = e.error === "not-allowed" ? "Autorisez le micro pour ce site." : "Erreur micro : " + e.error;
    };
    rec.onend = () => {
      listening = null;
      mic.textContent = "🎤 Dicter";
    };
    rec.start();
    listening = rec;
    mic.textContent = "⏹ Arrêter";
    status.textContent = "Parlez, puis appuyez sur Envoyer.";
  });

  bar.append(picker, status);
  const zone = input.parentElement;
  zone.parentElement.insertBefore(bar, zone);
})();
