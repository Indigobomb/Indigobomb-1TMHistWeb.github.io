document.addEventListener("DOMContentLoaded", () => {
  const viewport = document.getElementById("viewport");
  const stage = document.getElementById("panzoom-stage");
  const mainImage = document.getElementById("main-image");
  const pins = document.querySelectorAll(".pin");

  const card = document.getElementById("teleprompter-card");
  const partTitle = document.getElementById("part-title");
  const teleprompterText = document.getElementById("teleprompter-text");
  const audioPlayer = document.getElementById("audio-player");
  const closeCardBtn = document.getElementById("close-card");

  const debugMode = new URLSearchParams(window.location.search).get("debug") === "1";

  // 1. Inicializar Panzoom una vez que la imagen haya cargado sus dimensiones reales
  let panzoom;
  function initPanzoom() {
    if (panzoom) return;
    panzoom = Panzoom(stage, {
      maxScale: 6,
      minScale: 0.8,
      step: 0.35
    });
  }

  if (mainImage.complete) {
    initPanzoom();
  } else {
    mainImage.addEventListener("load", initPanzoom);
  }

  // Zoom con la rueda del ratón
  viewport.addEventListener("wheel", (event) => {
    if (!panzoom) return;
    event.preventDefault();
    panzoom.zoomWithWheel(event);
  }, { passive: false });

  // Botones +, − y ⟲
  document.getElementById("zoom-in").addEventListener("click", () => panzoom?.zoomIn());
  document.getElementById("zoom-out").addEventListener("click", () => panzoom?.zoomOut());
  document.getElementById("zoom-reset").addEventListener("click", () => panzoom?.reset());

  // 2. Actualizar escala de pines y evitar clics accidentales al arrastrar
  let isDraggingMap = false;
  stage.addEventListener("panzoomstart", () => { isDraggingMap = false; });
  stage.addEventListener("panzoomchange", (e) => {
    isDraggingMap = true;
    stage.style.setProperty("--zoom", e.detail.scale);
  });

  // 3. Cargar texto y audio al pulsar cada pin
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
      if (isDraggingMap || debugMode) return;
      loadPart(pin.dataset.part);
    });
  });

  // 4. Auto-scroll del teleprompter sincronizado con el audio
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

  // 5. MODO EDITOR VISUAL (?debug=1): Arrastra los pines con el ratón y copia el HTML listo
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
        .map((p) => `        <button class="pin" data-part="${p.dataset.part}" style="top: ${p.style.top}; left: ${p.style.left};">${p.dataset.part}</button>`)
        .join("\n");
      navigator.clipboard?.writeText(htmlLines);
      alert("¡Copiado! Pega estas 8 líneas dentro de <div class=\"image-wrapper\"> en tu index.html.");
    });
  }
});