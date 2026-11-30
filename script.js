document.addEventListener("DOMContentLoaded", () => {
  const viewport = document.getElementById("viewport");
  const wrapper = document.getElementById("image-wrapper");
  const mainImage = document.getElementById("main-image");
  const pins = document.querySelectorAll(".pin");

  const card = document.getElementById("teleprompter-card");
  const partTitle = document.getElementById("part-title");
  const teleprompterText = document.getElementById("teleprompter-text");
  const audioPlayer = document.getElementById("audio-player");
  const closeCardBtn = document.getElementById("close-card");

  const debugMode = new URLSearchParams(window.location.search).get("debug") === "1";

  // 1. Control nativo de Zoom y Paneo (0, 0 siempre es el centro exacto)
  let scale = 1;
  let panX = 0;
  let panY = 0;
  let isPanning = false;
  let didDrag = false;
  let startX = 0;
  let startY = 0;

  function applyTransform() {
    wrapper.style.transform = `translate(${panX}px, ${panY}px) scale(${scale})`;
    wrapper.style.setProperty("--zoom", scale);
  }

  function setZoom(newScale) {
    scale = Math.max(0.8, Math.min(6, newScale));
    if (scale === 1) {
      panX = 0;
      panY = 0;
    }
    applyTransform();
  }

  // Rueda del ratón para hacer zoom
  viewport.addEventListener("wheel", (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.15 : 0.85;
    setZoom(scale * factor);
  }, { passive: false });

  // Arrastrar para mover la imagen (ratón o dedo)
  viewport.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".pin")) return;
    isPanning = true;
    didDrag = false;
    startX = e.clientX - panX;
    startY = e.clientY - panY;
  });

  window.addEventListener("pointermove", (e) => {
    if (!isPanning) return;
    const nextX = e.clientX - startX;
    const nextY = e.clientY - startY;
    if (Math.hypot(nextX - panX, nextY - panY) > 3) {
      didDrag = true;
    }
    panX = nextX;
    panY = nextY;
    applyTransform();
  });

  window.addEventListener("pointerup", () => {
    isPanning = false;
  });

  // Botones +, − y ⟲
  document.getElementById("zoom-in").addEventListener("click", () => setZoom(scale * 1.25));
  document.getElementById("zoom-out").addEventListener("click", () => setZoom(scale * 0.8));
  document.getElementById("zoom-reset").addEventListener("click", () => {
    scale = 1;
    panX = 0;
    panY = 0;
    applyTransform();
  });

  // 2. Cargar texto y audio al pulsar cada pin
  async function loadPart(partNumber) {
    pins.forEach((p) => p.classList.toggle("active", p.dataset.part === String(partNumber)));

    partTitle.textContent = `Parte ${partNumber}`;
    teleprompterText.textContent = "Cargando texto...";
    teleprompterText.scrollTop = 0;
    card.classList.remove("hidden");

    try {
      const response = await fetch(`text/part${partNumber}.txt`);
      if (!response.ok) throw new Error("No encontrado");
      const text = await response.text();
      teleprompterText.textContent = text;
    } catch (err) {
      teleprompterText.textContent = `[No se encontró text/part${partNumber}.txt]`;
    }

    audioPlayer.src = `audio/part${partNumber}.mp3`;
    audioPlayer.play().catch(() => {});
  }

  pins.forEach((pin) => {
    pin.addEventListener("click", (e) => {
      e.stopPropagation();
      if (didDrag || debugMode) return;
      loadPart(pin.dataset.part);
    });
  });

  // 3. Auto-scroll del teleprompter
  audioPlayer.addEventListener("timeupdate", () => {
    if (!audioPlayer.duration) return;
    const progress = audioPlayer.currentTime / audioPlayer.duration;
    const maxScroll = teleprompterText.scrollHeight - teleprompterText.clientHeight;
    if (maxScroll > 0) {
      teleprompterText.scrollTop = progress * maxScroll;
    }
  });

  closeCardBtn.addEventListener("click", () => {
    audioPlayer.pause();
    card.classList.add("hidden");
    pins.forEach((p) => p.classList.remove("active"));
  });

  // 4. Modo editor visual (?debug=1)
  if (debugMode) {
    document.body.classList.add("debug-mode");
    const toast = document.getElementById("coord-toast");
    toast.classList.remove("hidden");
    toast.innerHTML = `<span>Arrastra los botones verdes a su sitio</span> <button id="copy-all-pins">Copiar HTML de todos</button>`;

    let activeDragPin = null;

    pins.forEach((pin) => {
      pin.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
        activeDragPin = pin;
        pin.setPointerCapture(e.pointerId);
      });

      pin.addEventListener("pointermove", (e) => {
        if (activeDragPin !== pin) return;
        e.stopPropagation();
        const rect = mainImage.getBoundingClientRect();
        const leftPct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)).toFixed(1);
        const topPct = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)).toFixed(1);
        pin.style.left = `${leftPct}%`;
        pin.style.top = `${topPct}%`;
      });

      pin.addEventListener("pointerup", (e) => {
        if (activeDragPin === pin) {
          e.stopPropagation();
          activeDragPin = null;
        }
      });
    });

    document.getElementById("copy-all-pins").addEventListener("click", () => {
      const htmlLines = Array.from(pins)
        .map((p) => `      <button class="pin" data-part="${p.dataset.part}" style="top: ${p.style.top}; left: ${p.style.left};">${p.dataset.part}</button>`)
        .join("\n");
      navigator.clipboard?.writeText(htmlLines);
      alert("¡Copiado! Pega estas 8 líneas dentro de <div class=\"image-wrapper\"> en tu index.html.");
    });
  }
});