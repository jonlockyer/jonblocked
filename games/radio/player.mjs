import { tracks } from "./catalogue.mjs";

const genres = ["All", "Electronic", "House", "Rap", "R&B", "Punk"];
const skipIcon =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5v14l11-7Z" fill="currentColor"/><path d="M19 5v14"/></svg>';
export function radio({ prefs, save, panel, trigger, toggle, skip, song }) {
  const audio = document.createElement("audio");
  audio.id = "music";
  audio.preload = "none";
  document.body.append(audio);
  const content = document.getElementById("content");
  prefs.track = Number.isInteger(prefs.track) && tracks[prefs.track] ? prefs.track : 3;
  prefs.volume = Number.isFinite(prefs.volume) ? Math.max(0, Math.min(1, prefs.volume)) : 0.32;
  audio.volume = prefs.volume;
  let failed = false;
  const packed = window.frameElement?.hasAttribute("srcdoc") ? parent.document : null;
  const artwork = (track) =>
    packed?.getElementById("art-" + track.cover)?.textContent ||
    new URL("../radio/art/" + track.cover, document.baseURI).href;
  // Publish metadata from the same frame that owns the playing audio element.
  const session = navigator.mediaSession;
  function publish(track) {
    if (!session || !window.MediaMetadata) return;
    const src = artwork(track);
    try {
      session.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: track.album,
        artwork: [
          {
            src,
            sizes: track.size + "x" + track.size,
            type: track.cover.endsWith(".png") ? "image/png" : "image/jpeg",
          },
        ],
      });
    } catch {
      // Some older browsers reject embedded data URLs.
      session.metadata = new MediaMetadata({ title: track.title, artist: track.artist, album: track.album });
    }
  }
  function position() {
    if (!session?.setPositionState || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    session.setPositionState({
      duration: audio.duration,
      playbackRate: audio.playbackRate,
      position: Math.min(audio.duration, audio.currentTime),
    });
  }
  if (session) {
    const actions = {
      play: () => setMusic(true),
      pause: () => setMusic(false),
      previoustrack: () => step(-1),
      nexttrack: () => step(1),
      seekto: ({ seekTime }) => {
        if (Number.isFinite(seekTime) && Number.isFinite(audio.duration))
          audio.currentTime = Math.max(0, Math.min(audio.duration, seekTime));
      },
    };
    for (const [name, handler] of Object.entries(actions)) {
      try {
        session.setActionHandler(name, handler);
      } catch {
        /* Controls vary by OS. */
      }
    }
    for (const name of ["loadedmetadata", "seeked", "playing", "pause"]) audio.addEventListener(name, position);
  }
  let channel = genres.includes(prefs.genre) ? prefs.genre : "All";
  const included = (i) => channel === "All" || tracks[i].genre === channel;
  function step(direction) {
    for (let n = 1; n <= tracks.length; n++) {
      const index = (prefs.track + n * direction + tracks.length) % tracks.length;
      if (included(index)) return select(index);
    }
  }
  function sync() {
    const track = tracks[prefs.track];
    const playing = !audio.paused;
    const label = playing ? "Pause music" : "Play music";
    trigger.setAttribute("aria-label", "Radio · " + track.title + " by " + track.artist);
    trigger.title = trigger.getAttribute("aria-label");
    trigger.classList.toggle("on-air", playing);
    if (session && audio.dataset.id) session.playbackState = playing ? "playing" : "paused";
    if (song) {
      const sleeve = song.querySelector("img");
      if (sleeve.dataset.cover !== track.cover) {
        sleeve.dataset.cover = track.cover;
        sleeve.src = artwork(track);
      }
      song.querySelector("strong").textContent = track.title;
      song.querySelector("small").textContent = failed ? "Tap to retry" : track.artist;
      song.parentNode.classList.toggle("playing", playing);
      toggle.querySelector("use").setAttribute("href", playing ? "#stop" : "#plane");
      toggle.setAttribute("aria-label", label);
    }
    const box = content.querySelector(".station");
    if (!box) return;
    box.querySelector(".radio-toggle").textContent = label;
    box.querySelector("output").textContent = failed
      ? "Playback failed. Try another song."
      : track.title + " · " + track.artist;
    box.querySelectorAll("[data-song]").forEach((el) => {
      const current = Number(el.dataset.song) === prefs.track;
      el.setAttribute("aria-pressed", String(current));
      el.classList.toggle("playing", current && playing);
    });
  }
  function play() {
    if (!prefs.music) return;
    const track = tracks[prefs.track];
    failed = false;
    if (audio.dataset.id !== String(prefs.track)) {
      // The single-file edition stores one copy of each MP3 in its parent document.
      audio.src = packed?.getElementById("radio-" + track.id)?.textContent || "../" + track.path;
      publish(track);
      audio.dataset.id = String(prefs.track);
    }
    audio.play().catch((e) => {
      if (e.name !== "AbortError") {
        failed = true;
        sync();
      }
    });
    sync();
  }
  function setMusic(on) {
    prefs.music = on;
    save();
    if (on) play();
    else audio.pause();
    sync();
  }
  function select(i) {
    prefs.track = i;
    prefs.genre = channel;
    setMusic(true);
  }
  function volume(value) {
    prefs.volume = value;
    audio.volume = value;
    save();
  }
  function open(back) {
    panel(
      "Radio",
      `<div class="station">
      <output aria-live="polite"></output>
      <div class="radio-actions"><button aria-label="Previous song">${skipIcon}</button><button class="radio-toggle"></button><button aria-label="Next song">${skipIcon}</button></div>
      <label>Music volume<input type="range" min="0" max="100" value="${Math.round(prefs.volume * 100)}"></label>
      <div class="channels" role="group" aria-label="Choose a genre for playback"></div>
      <div class="track-list"></div>
      <details><summary>Credits and licenses</summary><p>Full recordings re-encoded as MP3. Original release art for All Systems Online, Beat Doctor and Wordsmith. Jonblocked sleeves for Melodic In Fusion, BE7A and Ben Clock. Tap a title for the source.</p></details>
    </div>`,
      back,
    );
    const box = content.querySelector(".station");
    const [prev, change, next] = box.querySelectorAll("button");
    prev.onclick = () => step(-1);
    next.onclick = () => step(1);
    change.onclick = () => (audio.paused && !included(prefs.track) ? step(1) : setMusic(audio.paused));
    box.querySelector("input").oninput = (e) => volume(+e.target.value / 100);
    const channels = box.querySelector(".channels");
    for (const genre of genres) {
      const filter = document.createElement("button");
      filter.textContent = genre;
      filter.setAttribute("aria-pressed", String(genre === channel));
      filter.onclick = () => {
        channel = genre;
        prefs.genre = genre;
        save();
        for (const b of channels.children) b.setAttribute("aria-pressed", String(filter === b));
        for (const row of box.querySelectorAll("[data-song]")) row.hidden = !included(row.dataset.song);
      };
      channels.append(filter);
    }
    for (const [i, t] of tracks.entries()) {
      const row = document.createElement("button");
      row.dataset.song = i;
      row.hidden = !included(i);
      row.innerHTML =
        '<i aria-hidden="true"></i><span>' +
        t.title +
        "<small>" +
        t.artist +
        " · " +
        t.year +
        "</small></span><b>" +
        t.genre +
        "</b>";
      const cover = document.createElement("img");
      cover.alt = "";
      cover.src = artwork(t);
      row.prepend(cover);
      row.onclick = () => (i === prefs.track ? setMusic(audio.paused) : select(i));
      box.querySelector(".track-list").append(row);
      box
        .querySelector("details")
        .insertAdjacentHTML(
          "beforeend",
          `<p><a href="${t.source}" target="_blank" rel="noopener">${t.title}</a> · ${t.artist} · <a href="${t.license}" target="_blank" rel="noopener">${t.attribution}</a></p>`,
        );
    }
    sync();
  }
  trigger.onclick = () => open();
  if (toggle) toggle.onclick = () => setMusic(audio.paused);
  if (skip) skip.onclick = () => step(1);
  audio.onended = () => step(1);
  audio.onplay = audio.onpause = sync;
  audio.onerror = () => {
    failed = true;
    sync();
  };
  // The game pauses when hidden. Leave the radio under lock-screen control.
  window.addEventListener("pagehide", () => {
    audio.pause();
    if (session) {
      session.metadata = null;
      session.playbackState = "none";
    }
  });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted && audio.dataset.id) publish(tracks[prefs.track]);
  });
  sync();
  return { open, play, setMusic, volume };
}
