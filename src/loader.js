import "./loader.css";
import * as THREE from "three";

export function createLoaderUI({ message = "Paciência é a chave do coração", onLoad } = {}) {
  const root = document.createElement("div");
  root.id = "loading-screen";
  root.className = "loading-screen is-visible";
  root.innerHTML = `
    <div class="loading-blackout" aria-hidden="true"></div>
    <div class="loading-card">
      <div class="loading-heart" aria-hidden="true">❤</div>
      <div class="loading-message"></div>
      <div class="loading-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100">
        <div class="loading-bar-fill"></div>
      </div>
      <div class="loading-percent">0%</div>
    </div>
  `;

  const messageEl = root.querySelector(".loading-message");
  const barFill = root.querySelector(".loading-bar-fill");
  const percentEl = root.querySelector(".loading-percent");

  if (messageEl) messageEl.textContent = message;
  document.body.classList.add("is-loading");
  document.body.appendChild(root);

  const setProgress = (ratio) => {
    const clamped = Math.min(1, Math.max(0, ratio));
    if (barFill) barFill.style.transform = `scaleX(${clamped})`;
    if (percentEl) percentEl.textContent = `${Math.round(clamped * 100)}%`;
  };

  const capBeforeFinish = 0.98;
  let rawProgress = 0;
  let displayProgress = 0;
  let progressTarget = 0;
  let progressRaf = null;
  let finishing = false;
  let lastProgressAt = performance.now();
  let stuckNotified = false;

  const stopSmoothProgress = () => {
    if (progressRaf) cancelAnimationFrame(progressRaf);
    progressRaf = null;
  };

  const smoothProgressToTarget = () => {
    if (progressRaf) return;
    const step = () => {
      const diff = progressTarget - displayProgress;
      if (Math.abs(diff) < 0.002) {
        displayProgress = progressTarget;
        setProgress(displayProgress);
        progressRaf = null;
        return;
      }
      displayProgress += diff * 0.18;
      setProgress(displayProgress);
      progressRaf = requestAnimationFrame(step);
    };
    progressRaf = requestAnimationFrame(step);
  };

  const setRawProgress = (ratio) => {
    if (finishing || didFinish) return;
    const clamped = Math.min(1, Math.max(0, ratio));
    if (clamped > rawProgress) {
      rawProgress = clamped;
      lastProgressAt = performance.now();
    }
    progressTarget = Math.min(capBeforeFinish, rawProgress);
    smoothProgressToTarget();
  };

  const animateProgressTo = (target, durationMs) => new Promise((resolve) => {
    stopSmoothProgress();
    const start = performance.now();
    const from = displayProgress;
    const delta = target - from;
    if (durationMs <= 0 || Math.abs(delta) < 0.0001) {
      displayProgress = target;
      setProgress(displayProgress);
      resolve();
      return;
    }
    const tick = (now) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = t * (2 - t);
      displayProgress = from + delta * eased;
      setProgress(displayProgress);
      if (t < 1) {
        requestAnimationFrame(tick);
      } else {
        resolve();
      }
    };
    requestAnimationFrame(tick);
  });

  const setMessage = (text) => {
    if (messageEl) messageEl.textContent = text;
  };

  const show = () => {
    root.classList.add("is-visible");
    root.classList.remove("is-hidden");
  };

  const hide = () => {
    root.classList.add("is-hidden");
    root.classList.remove("is-visible");
  };

  const waitForTransition = (el, propertyName) => new Promise((resolve) => {
    if (!el) {
      resolve();
      return;
    }

    let done = false;
    let timeoutId = null;
    const cleanup = () => {
      if (done) return;
      done = true;
      if (timeoutId !== null) clearTimeout(timeoutId);
      el.removeEventListener("transitionend", onEnd);
      el.removeEventListener("transitioncancel", onCancel);
    };

    const onEnd = (event) => {
      if (event.target !== el) return;
      if (propertyName && event.propertyName !== propertyName) return;
      cleanup();
      resolve();
    };

    const onCancel = (event) => {
      if (event.target !== el) return;
      if (propertyName && event.propertyName !== propertyName) return;
      cleanup();
      resolve();
    };

    const toMs = (value) => {
      const v = String(value).trim();
      if (v.endsWith("ms")) return parseFloat(v) || 0;
      if (v.endsWith("s")) return (parseFloat(v) || 0) * 1000;
      return parseFloat(v) || 0;
    };

    el.addEventListener("transitionend", onEnd);
    el.addEventListener("transitioncancel", onCancel);

    const styles = getComputedStyle(el);
    const durations = styles.transitionDuration.split(",").map((v) => toMs(v));
    const delays = styles.transitionDelay.split(",").map((v) => toMs(v));
    const maxDuration = durations.length ? Math.max(...durations) : 0;
    const maxDelay = delays.length ? Math.max(...delays) : 0;
    const total = maxDuration + maxDelay;

    if (total === 0) {
      requestAnimationFrame(() => {
        cleanup();
        resolve();
      });
      return;
    }

    const fallbackMs = Math.min(6000, Math.max(1200, total + 500));
    timeoutId = window.setTimeout(() => {
      cleanup();
      resolve();
    }, fallbackMs);
  });

  const sleep = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));
  const MAX_WAIT_FOR_FIRST_FRAME_MS = 1600;
  const HOLD_AT_98_MS = 3000;
  const BOOT_TIMEOUT_MS = 7000;
  const HOLD_AFTER_100_MS = 600;
  const WATCHDOG_IDLE_MS = 25000;

  let sceneBootPromise = null;
  const startSceneBoot = () => {
    if (sceneBootPromise) return sceneBootPromise;
    if (typeof onLoad === "function") {
      try {
        const maybePromise = onLoad();
        if (maybePromise && typeof maybePromise.then === "function") {
          sceneBootPromise = maybePromise;
        } else {
          // Fallback: wait at least one render tick if the caller does not return a Promise.
          sceneBootPromise = new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        }
      } catch (err) {
        sceneBootPromise = Promise.reject(err);
      }
    } else {
      sceneBootPromise = Promise.resolve();
    }
    return sceneBootPromise;
  };

  const watchdogId = window.setInterval(() => {
    if (didFinish) {
      window.clearInterval(watchdogId);
      return;
    }
    const idleMs = performance.now() - lastProgressAt;
    if (!stuckNotified && idleMs > WATCHDOG_IDLE_MS) {
      stuckNotified = true;
      setMessage("Preparando o cenário...");
      progressTarget = Math.max(progressTarget, capBeforeFinish);
      smoothProgressToTarget();
    }
  }, 1000);

  const finalizeProgressAndFinish = async () => {
    if (finishing) return;
    finishing = true;
    progressTarget = capBeforeFinish;
    if (displayProgress < capBeforeFinish - 0.002) {
      await animateProgressTo(capBeforeFinish, 320);
    } else {
      displayProgress = capBeforeFinish;
      setProgress(displayProgress);
    }

    // Keep 98% visible so users feel the load completed (no heavy work here).
    await sleep(HOLD_AT_98_MS);

    // Boot the scene BEFORE the vignette so the heart animation never stutters.
    const boot = startSceneBoot();
    const ready = boot ? boot.catch(() => { }) : Promise.resolve();
    const timeout = sleep(BOOT_TIMEOUT_MS);
    const raced = await Promise.race([ready.then(() => "ready"), timeout.then(() => "timeout")]);
    if (raced === "timeout") {
      setMessage("Preparando cenário...");
      await ready;
    }

    rawProgress = Math.max(rawProgress, 1);
    await animateProgressTo(1, 360);
    await sleep(HOLD_AFTER_100_MS);
    await finish();
  };

  let didFinish = false;
  const finish = async () => {
    if (didFinish) return;
    didFinish = true;
    window.clearInterval(watchdogId);

    const blackout = root.querySelector(".loading-blackout");
    const heart = root.querySelector(".loading-heart");

    if (heart) {
      const rect = heart.getBoundingClientRect();
      const finalX = window.innerWidth * 0.5 - rect.width * 0.5;
      const finalY = window.innerHeight * 0.5 - rect.height * 0.5;
      const dx = finalX - rect.left;
      const dy = finalY - rect.top;

      heart.classList.add("floating");
      heart.style.position = "fixed";
      heart.style.left = `${rect.left}px`;
      heart.style.top = `${rect.top}px`;
      heart.style.width = `${rect.width}px`;
      heart.style.height = `${rect.height}px`;
      heart.style.margin = "0";
      heart.style.display = "flex";
      heart.style.alignItems = "center";
      heart.style.justifyContent = "center";
      heart.style.setProperty("--heart-dx", `${dx}px`);
      heart.style.setProperty("--heart-dy", `${dy}px`);
      const minSide = Math.min(window.innerWidth, window.innerHeight);
      const targetPx = Math.max(90, Math.min(140, minSide * 0.12));
      const travelScale = targetPx / (rect.height || 32);
      heart.style.setProperty("--heart-scale", String(travelScale));
      heart.style.setProperty("--heart-beat", "1");
      heart.style.setProperty("--heart-hold", "0.6s");
      root.appendChild(heart);
    }

    // Start blackout first, then heart travel on the next frame to avoid "teleport".
    if (heart) {
      heart.getBoundingClientRect();
    }
    await new Promise((resolve) => requestAnimationFrame(resolve));
    root.classList.add("phase-final");
    await new Promise((resolve) => requestAnimationFrame(resolve));
    root.classList.add("phase-heart");

    if (heart) {
      // Ensure layout is committed before triggering the FLIP transition.
      heart.getBoundingClientRect();
      const transformsReady = Promise.all([
        waitForTransition(blackout, "opacity"),
        waitForTransition(heart, "transform")
      ]);
      await transformsReady;

      // One heartbeat: scale up then back.
      heart.style.setProperty("--heart-beat", "1.12");
      await waitForTransition(heart, "transform");
      heart.style.setProperty("--heart-beat", "1");
      await waitForTransition(heart, "transform");

      root.classList.add("phase-heart-out");
      await waitForTransition(heart, "opacity");
    } else {
      await waitForTransition(blackout, "opacity");
    }

    // Reveal as soon as we have a first frame OR the cap timeout hits (whichever comes first).
    const ready = sceneBootPromise ? sceneBootPromise.catch(() => { }) : Promise.resolve();
    await Promise.race([ready, sleep(MAX_WAIT_FOR_FIRST_FRAME_MS)]);

    // Reveal scene only when we are sure a frame exists behind the blackout.
    root.classList.add("phase-reveal");
    await waitForTransition(blackout, "opacity");

    root.remove();
    document.body.classList.remove("is-loading");
  };

  const manager = new THREE.LoadingManager();
  manager.onStart = () => {
    show();
    displayProgress = 0;
    rawProgress = 0;
    progressTarget = 0;
    setRawProgress(0.02);
  };
  manager.onProgress = (url, loaded, total) => {
    const ratio = total ? loaded / total : 0;
    setRawProgress(ratio);
  };
  manager.onLoad = async () => {
    await finalizeProgressAndFinish();
  };
  manager.onError = () => {
    setMessage("Algo saiu do caminho, mas seguimos...");
  };

  return { manager, setMessage, setProgress, show, hide };
}
