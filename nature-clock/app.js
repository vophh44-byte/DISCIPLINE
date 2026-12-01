(() => {
  const $ = (id) => document.getElementById(id);
  const setup = $("setup"), theatre = $("theatre"), form = $("video-form");
  const urlInput = $("youtube-url"), error = $("error"), clock = $("clock");
  const playerError = $("player-error");
  let player = null, apiReady = false, pendingVideo = null, format = "24";

  function videoId(value) {
    try {
      const u = new URL(value.trim());
      if (u.hostname === "youtu.be") return u.pathname.slice(1).split("/")[0];
      if (/(^|\.)youtube\.com$/.test(u.hostname) || /(^|\.)youtube-nocookie\.com$/.test(u.hostname)) {
        if (u.pathname === "/watch") return u.searchParams.get("v");
        const match = u.pathname.match(/^\/(?:embed|shorts|live)\/([^/?]+)/);
        return match ? match[1] : null;
      }
    } catch (_) {}
    return null;
  }
  function showPlayerError(message) {
    playerError.textContent = message;
    playerError.classList.remove("hidden");
  }
  function start(raw) {
    const id = videoId(raw);
    if (!id || !/^[\w-]{11}$/.test(id)) {
      error.textContent = "That link doesn't look like a valid YouTube video. Please check it and try again.";
      return;
    }
    error.textContent = "";
    playerError.classList.add("hidden");
    localStorage.setItem("natureclock-video", raw);
    pendingVideo = id;
    setup.classList.add("hidden");
    theatre.classList.remove("hidden");
    loadApi();
    if (apiReady) createPlayer(id);
  }
  function loadApi() {
    if (window.YT && window.YT.Player) { apiReady = true; if (pendingVideo) createPlayer(pendingVideo); return; }
    if (document.getElementById("youtube-iframe-api")) return;
    const script = document.createElement("script");
    script.id = "youtube-iframe-api"; script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => showPlayerError("YouTube's player could not be loaded. Check your internet connection, then try again.");
    document.head.appendChild(script);
  }
  window.onYouTubeIframeAPIReady = () => { apiReady = true; if (pendingVideo) createPlayer(pendingVideo); };
  function createPlayer(id) {
    pendingVideo = null;
    if (player && player.destroy) player.destroy();
    const oldPlayer = $("player");
    const freshPlayer = document.createElement("div");
    freshPlayer.id = "player";
    oldPlayer.replaceWith(freshPlayer);
    player = new YT.Player("player", {
      videoId: id,
      host: "https://www.youtube-nocookie.com",
      playerVars: {autoplay:1,controls:0,rel:0,modestbranding:1,iv_load_policy:3,playsinline:1,disablekb:1,fs:0},
      events: {
        onReady: (event) => { playerError.classList.add("hidden"); event.target.playVideo(); },
        onError: (event) => {
          const messages = {
            2: "The video link or video ID is invalid.",
            5: "This video cannot be played in the HTML5 player.",
            100: "This video was removed or is private.",
            101: "The owner of this video does not allow it to be embedded.",
            150: "The owner of this video does not allow it to be embedded."
          };
          showPlayerError(messages[event.data] || "YouTube could not play this video. It may be unavailable or restricted.");
        }
      }
    });
  }
  function tick() {
    const now = new Date();
    const options = {hour:"2-digit",minute:"2-digit",...( $("show-seconds").checked ? {second:"2-digit"} : {} ),hour12:format === "12"};
    $("time").textContent = new Intl.DateTimeFormat(undefined, options).format(now);
    $("date").textContent = new Intl.DateTimeFormat(undefined,{weekday:"long",month:"long",day:"numeric"}).format(now).toUpperCase();
  }
  form.addEventListener("submit", e => { e.preventDefault(); start(urlInput.value); });
  $("settings-toggle").addEventListener("click", () => $("settings").classList.toggle("hidden"));
  $("close-settings").addEventListener("click", () => $("settings").classList.add("hidden"));
  $("position").addEventListener("change", e => { clock.className = "clock " + e.target.value; });
  $("format").addEventListener("change", e => { format = e.target.value; tick(); });
  $("size").addEventListener("input", e => clock.style.setProperty("--clock-size", e.target.value + "px"));
  $("colour").addEventListener("input", e => clock.style.color = e.target.value);
  $("show-date").addEventListener("change", e => $("date").hidden = !e.target.checked);
  $("show-seconds").addEventListener("change", tick);
  $("fullscreen-toggle").addEventListener("click", () => {
    if (!document.fullscreenElement) $("player-wrap").requestFullscreen?.();
    else document.exitFullscreen?.();
  });
  $("exit").addEventListener("click", () => {
    if (player && player.pauseVideo) player.pauseVideo();
    theatre.classList.add("hidden"); setup.classList.remove("hidden");
    if (document.fullscreenElement) document.exitFullscreen?.();
  });
  $("change-video").addEventListener("click", () => $("exit").click());
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") $("settings").classList.add("hidden");
    if (e.key.toLowerCase() === "f" && !theatre.classList.contains("hidden")) $("fullscreen-toggle").click();
  });
  const saved = localStorage.getItem("natureclock-video");
  if (saved) urlInput.value = saved;
  tick(); setInterval(tick, 250);
})();