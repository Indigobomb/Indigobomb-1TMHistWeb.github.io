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

  // 1. Inicializar Panzoom (zoom con rueda del ratón, pellizco táctil y arrastre)
  const panzoom = Panzoom(stage, {
    maxScale: 6,
    minScale: 0.8,
    contain: "outside",
    step: 0.35
  });

  // Zoom con la rueda del ratón sobre el visor
  viewport.addEventListener("wheel", (event) => {
    event.preventDefault();
    panzoom.zoomWithWheel(event);
  }, { passive: false });

  // Botones de control de zoom en la barra superior
  document.getElementById("zoom-in").addEventListener("click", () => panzoom.zoomIn());
  document.getElementById("zoom-out").addEventListener("click", () => panzoom.zoomOut());
  document.getElementById("zoom-reset").addEventListener("click", () => panzoom.reset());

  // 2. Evitar que arrastrar la imagen dispare un clic accidental en un pin
  let isDragging = false;
  stage.addEventListener("panzoomstart", () => { isDragging = false; });
  stage.addEventListener("panzoomchange", () => { isDragging = true; });

  // 3. Cargar texto y audio al pulsar cada pin numerado
  async function loadPart(partNumber) {
    pins.forEach((p) => p.classList.toggle("active", p.dataset.part === String(partNumber)));

    partTitle.textContent = `Parte ${partNumber}`;
    teleprompterText.textContent = "Cargando texto...";
    teleprompterText.scrollTop = 0;
    card.classList.remove("hidden");

    // Cargar archivo de texto (text/part1.txt ... part6.txt)
    try {
      const response = await fetch(`text/part${partNumber}.txt`);
      if (!response.ok) throw new Error("No encontrado");
      const text = await response.text();
      teleprompterText.textContent = text;
    } catch (err) {
      teleprompterText.textContent = `[No se encontró text/part${partNumber}.txt]`;
    }

    // Cargar y reproducir audio (audio/part1.mp3 ... part6.mp3)
    audioPlayer.src = `audio/part${partNumber}.mp3`;
    audioPlayer.play().catch(() => {
      // Algunos navegadores requieren pulsar Play manualmente la primera vez
    });
  }

  pins.forEach((pin) => {
    pin.addEventListener("click", (e) => {
      e.stopPropagation();
      if (isDragging) return;
      loadPart(pin.dataset.part);
    });
  });

  // 4. Auto-scroll del teleprompter sincronizado con el progreso del audio
  audioPlayer.addEventListener("timeupdate", () => {
    if (!audioPlayer.duration) return;
    const progress = audioPlayer.currentTime / audioPlayer.duration;
    const maxScroll = teleprompterText.scrollHeight - teleprompterText.clientHeight;
    if (maxScroll > 0) {
      teleprompterText.scrollTop = progress * maxScroll;
    }
  });

  // Cerrar tarjeta y pausar audio
  closeCardBtn.addEventListener("click", () => {
    audioPlayer.pause();
    card.classList.add("hidden");
    pins.forEach((p) => p.classList.remove("active"));
  });

  // 5. Modo ayuda para posicionar pines fácilmente (?debug=1 al final de la URL)
  const debugMode = new URLSearchParams(window.location.search).get("debug") === "1";
  if (debugMode) {
    const toast = document.getElementById("coord-toast");
    toast.classList.remove("hidden");
    toast.textContent = "Modo Coordenadas: Haz clic en cualquier punto de la imagen";

    mainImage.addEventListener("click", (e) => {
      if (isDragging) return;
      const rect = mainImage.getBoundingClientRect();
      const leftPct = (((e.clientX - rect.left) / rect.width) * 100).toFixed(1);
      const topPct = (((e.clientY - rect.top) / rect.height) * 100).toFixed(1);
      const snippet = `style="top: ${topPct}%; left: ${leftPct}%;"`;

      toast.textContent = `Copiado: ${snippet}`;
      navigator.clipboard?.writeText(snippet).catch(() => {});
    });
  }
});