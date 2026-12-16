"use client";

import { useEffect, useRef } from "react";

// ---------------------------------------------------------------------------
// Tuning knobs. Change these to adjust the feel of the reveal.
// ---------------------------------------------------------------------------
const SHARD = {
  radius: 0.28, // shard size as a share of the portrait width (large screens)
  radiusSmall: 0.22, // same, on screens under 700px wide
  speedGrow: 0.00022, // extra size per px/s of cursor speed
  maxGrow: 0.28, // cap on that extra size
  followMs: 60, // how closely the shard chases the cursor (lower = tighter)
  fadeMs: 260, // how long the trail lingers (time constant)
  morphMs: 520, // how often the shard changes shape while the cursor moves
  shapes: 6, // how many different organic blobs to cycle through
  points: 10, // control points per shape
  stretch: 0.00035, // elongation per px/s of movement
  maxStretch: 0.22, // cap on that elongation
  angleFollowMs: 260, // how quickly the shard turns toward its heading
};

const IDLE = {
  delayMs: 1500, // wait this long after real pointer activity before resuming
  blendInMs: 900, // glide/fade the idle reveal in over this long
  xAmplitude: 0.27, // horizontal travel as a share of the portrait width
  yAmplitude: 0.22, // vertical travel as a share of the portrait height
  xPeriod: 5200, // larger values create slower movement
  yPeriod: 6900,
  followMs: 170, // idle shard floats rather than snaps
  opacity: 0.72, // keep the autonomous reveal quieter than direct interaction
  radiusScale: 0.82, // slightly smaller shard while idle
  morphMs: 2400, // how often the idle shard changes shape
  morphDurationMs: 1600, // how long that shape change takes
  spin: 0.00016, // slow rotation while idle (radians per ms)
};

// Small seeded random generator so the shapes are the same on every load.
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth, liquid, splatter-like blobs. All shapes share the same lobe count
// and amplitude so morphing between them reads as a gentle reorientation
// rather than a pulsing size change.
function createShapes() {
  const random = mulberry32(11);
  return Array.from({ length: SHARD.shapes }, () => {
    const corners = [];
    const baseAngle = random() * Math.PI * 2;
    const lobes = 3;
    const lobePhase = random() * Math.PI * 2;
    const wobble = random() * Math.PI * 2;

    for (let i = 0; i < SHARD.points; i += 1) {
      const t = i / SHARD.points;
      const angle = baseAngle + t * Math.PI * 2;
      const lobe = Math.sin(t * Math.PI * 2 * lobes + lobePhase) * 0.13;
      const small =
        Math.sin(t * Math.PI * 2 * (lobes + 2) + wobble) * 0.05;
      const radius = 0.76 + lobe + small + (random() - 0.5) * 0.05;
      corners.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
    }
    return corners;
  });
}

// Traces a smooth closed curve through the control points using a
// Catmull-Rom spline converted to cubic Beziers. No straight edges, no
// visible corners — which is what makes the shape read as a liquid blob
// rather than a jagged star.
function traceSmoothClosedPath(ctx, points) {
  const n = points.length;
  if (n < 3) return;

  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);

  for (let i = 0; i < n; i += 1) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];

    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;

    ctx.bezierCurveTo(c1x, c1y, c2x, c2y, p2[0], p2[1]);
  }

  ctx.closePath();
}

function splitObjectPosition(position) {
  const values = position.trim().toLowerCase().split(/\s+/);
  const vertical = (value) => value === "top" || value === "bottom";
  const horizontal = (value) => value === "left" || value === "right";

  if (values.length === 1) {
    return vertical(values[0]) ? ["center", values[0]] : [values[0], "center"];
  }

  if (vertical(values[0]) && horizontal(values[1])) {
    return [values[1], values[0]];
  }

  return [values[0], values[1]];
}

function getPositionOffset(value, freeSpace) {
  if (value === "left" || value === "top") return 0;
  if (value === "right" || value === "bottom") return freeSpace;
  if (value === "center") return freeSpace / 2;
  if (value.endsWith("%")) {
    return (freeSpace * Number.parseFloat(value)) / 100;
  }
  if (value.endsWith("px")) {
    return Number.parseFloat(value);
  }

  return freeSpace / 2;
}

export function calculateImageFit(
  imageWidth,
  imageHeight,
  boxWidth,
  boxHeight,
  objectFit = "contain",
  objectPosition = "50% 50%",
) {
  if (
    ![imageWidth, imageHeight, boxWidth, boxHeight].every(Number.isFinite) ||
    imageWidth <= 0 ||
    imageHeight <= 0 ||
    boxWidth <= 0 ||
    boxHeight <= 0
  ) {
    return null;
  }

  const containScale = Math.min(boxWidth / imageWidth, boxHeight / imageHeight);
  const scale =
    objectFit === "cover"
      ? Math.max(boxWidth / imageWidth, boxHeight / imageHeight)
      : objectFit === "none"
        ? 1
        : objectFit === "scale-down"
          ? Math.min(1, containScale)
          : containScale;
  const width = imageWidth * scale;
  const height = imageHeight * scale;
  const [horizontalPosition, verticalPosition] = splitObjectPosition(
    objectPosition,
  );

  return {
    x: getPositionOffset(horizontalPosition, boxWidth - width),
    y: getPositionOffset(verticalPosition, boxHeight - height),
    width,
    height,
  };
}

function fitsMatch(first, second) {
  return (
    first === second ||
    (first !== null &&
      second !== null &&
      Math.abs(first.x - second.x) < 0.01 &&
      Math.abs(first.y - second.y) < 0.01 &&
      Math.abs(first.width - second.width) < 0.01 &&
      Math.abs(first.height - second.height) < 0.01)
  );
}

function waitForImage(image, label, signal) {
  return new Promise((resolve, reject) => {
    let settled = false;

    const cleanup = () => {
      image.removeEventListener("load", handleLoad);
      image.removeEventListener("error", handleError);
      signal.removeEventListener("abort", handleAbort);
    };

    const settleError = (error) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    };

    const handleAbort = () => {
      settleError(new DOMException("Image loading was cancelled.", "AbortError"));
    };

    const handleError = () => {
      settleError(new Error(`Unable to load the ${label} portrait image.`));
    };

    const handleLoad = async () => {
      if (settled) return;
      cleanup();

      try {
        if (typeof image.decode === "function") {
          await image.decode();
        }
        if (!image.naturalWidth || !image.naturalHeight) {
          throw new Error("The image has no decoded dimensions.");
        }
        settled = true;
        resolve(image);
      } catch (error) {
        settleError(
          new Error(`Unable to decode the ${label} portrait image.`, {
            cause: error,
          }),
        );
      }
    };

    if (!(image.currentSrc || image.src)) {
      settleError(new Error(`The ${label} portrait image has no source.`));
      return;
    }

    if (signal.aborted) {
      handleAbort();
      return;
    }

    signal.addEventListener("abort", handleAbort, { once: true });

    if (image.complete) {
      if (image.naturalWidth && image.naturalHeight) {
        void handleLoad();
      } else {
        handleError();
      }
      return;
    }

    image.addEventListener("load", handleLoad, { once: true });
    image.addEventListener("error", handleError, { once: true });
  });
}

export default function InteractivePortrait({
  alternateSrc,
  primaryImageRef,
  className,
  isAlternatePinned = false,
}) {
  const canvasRef = useRef(null);
  const isAlternatePinnedRef = useRef(isAlternatePinned);
  const refreshPinnedModeRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const primaryImage = primaryImageRef.current;

    if (!canvas || !primaryImage) {
      return undefined;
    }

    if (typeof alternateSrc !== "string" || !alternateSrc.trim()) {
      console.error("The alternate portrait image requires a valid source.");
      return undefined;
    }

    const context = canvas.getContext("2d");
    const maskCanvas = document.createElement("canvas");
    const maskContext = maskCanvas.getContext("2d");

    if (!context || !maskContext) {
      console.error("The portrait reveal requires a 2D canvas context.");
      return undefined;
    }

    const alternateImage = new window.Image();
    alternateImage.decoding = "async";
    alternateImage.src = alternateSrc;
    const imageLoadController = new AbortController();
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const shapes = createShapes();

    let disposed = false;
    let animationFrame = 0;
    let alternateReady = false;
    let activePointerId = null;
    let pointerInside = false;
    let target = null;
    let current = null;
    let speed = 0;
    let lastFrameTime = 0;
    let lastStampTime = 0;
    let lastMorphTime = 0;
    let lastUserActivity = performance.now();
    let isVisible = !document.hidden;
    let isInViewport = true;
    let currentPixelRatio = 0;
    let imageFit = null;
    let boxWidth = 0;
    let boxHeight = 0;

    // Shape morph state.
    let shapeA = shapes[0];
    let shapeB = shapes[0];
    let shapeMorphStart = -Infinity;
    let shapeMorphDuration = SHARD.morphMs;
    let shapeIndex = 0;

    // Orientation state. Direction is low-pass filtered before it drives
    // rotation so noisy cursor motion cannot swing the blob back and forth.
    let angle = 0;
    let targetAngle = 0;
    let dirX = 0;
    let dirY = 0;

    // Idle state.
    let idleStartTime = 0;
    let idleOrigin = null;
    let wasIdle = false;

    const wrapAngle = (value) => Math.atan2(Math.sin(value), Math.cos(value));

    // The shape currently being drawn, interpolated between shapeA and
    // shapeB so morphs are continuous rather than snapping.
    const getMorphedShape = (timestamp) => {
      const raw = (timestamp - shapeMorphStart) / shapeMorphDuration;
      if (!Number.isFinite(raw) || raw <= 0) return shapeA;
      if (raw >= 1) return shapeB;
      const t = raw * raw * (3 - 2 * raw);
      return shapeA.map(([ax, ay], index) => {
        const [bx, by] = shapeB[index];
        return [ax + (bx - ax) * t, ay + (by - ay) * t];
      });
    };

    const scheduleFrame = () => {
      if (
        animationFrame ||
        disposed ||
        !alternateReady ||
        !imageFit ||
        !isVisible ||
        !isInViewport
      ) {
        return;
      }
      animationFrame = window.requestAnimationFrame(animate);
    };

    refreshPinnedModeRef.current = (isPinned) => {
      pointerInside = false;
      activePointerId = null;
      target = null;
      current = null;
      speed = 0;
      lastFrameTime = 0;
      lastStampTime = 0;
      wasIdle = false;

      if (!isPinned) {
        clearAll();
        lastUserActivity = performance.now();
      }

      scheduleFrame();
    };

    const getIdlePosition = (timestamp) => {
      const x =
        boxWidth *
        (0.5 +
          IDLE.xAmplitude * Math.sin(timestamp / IDLE.xPeriod) +
          0.045 * Math.sin(timestamp / 11300 + 2.3));
      const y =
        boxHeight *
        (0.5 +
          IDLE.yAmplitude * Math.sin(timestamp / IDLE.yPeriod + 1.15) +
          0.04 * Math.sin(timestamp / 8700 + 0.6));
      return { x, y };
    };

    const clearAll = () => {
      maskContext.clearRect(0, 0, boxWidth, boxHeight);
      context.clearRect(0, 0, boxWidth, boxHeight);
    };

    const resizeCanvases = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) {
        return;
      }

      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      const pixelWidth = Math.round(width * pixelRatio);
      const pixelHeight = Math.round(height * pixelRatio);
      const style = window.getComputedStyle(primaryImage);
      const nextFit = alternateImage.naturalWidth
        ? calculateImageFit(
            alternateImage.naturalWidth,
            alternateImage.naturalHeight,
            width,
            height,
            style.objectFit,
            style.objectPosition,
          )
        : null;
      const canvasSizeChanged =
        canvas.width !== pixelWidth || canvas.height !== pixelHeight;
      const maskSizeChanged =
        maskCanvas.width !== pixelWidth || maskCanvas.height !== pixelHeight;
      const pixelRatioChanged = currentPixelRatio !== pixelRatio;

      if (
        !canvasSizeChanged &&
        !maskSizeChanged &&
        !pixelRatioChanged &&
        fitsMatch(imageFit, nextFit) &&
        boxWidth === width &&
        boxHeight === height
      ) {
        return;
      }

      if (boxWidth && boxHeight) {
        [target, current].forEach((position) => {
          if (position) {
            position.x = (position.x / boxWidth) * width;
            position.y = (position.y / boxHeight) * height;
          }
        });
      }

      if (canvasSizeChanged) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      if (maskSizeChanged) {
        maskCanvas.width = pixelWidth;
        maskCanvas.height = pixelHeight;
      }
      if (canvasSizeChanged || pixelRatioChanged) {
        context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      }
      if (maskSizeChanged || pixelRatioChanged) {
        maskContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      }

      imageFit = nextFit;
      boxWidth = width;
      boxHeight = height;
      currentPixelRatio = pixelRatio;
      scheduleFrame();
    };

    // Draws one smooth organic blob into the mask at the current position.
    const stampShard = (timestamp, alpha, radiusScale, stretch) => {
      const share = boxWidth < 700 ? SHARD.radiusSmall : SHARD.radius;
      const grow = Math.min(speed * SHARD.speedGrow, SHARD.maxGrow);
      const radius = boxWidth * share * (1 + grow) * radiusScale;
      const shape = getMorphedShape(timestamp);

      maskContext.save();
      maskContext.globalAlpha = alpha;
      maskContext.translate(current.x, current.y);
      maskContext.rotate(angle);
      maskContext.scale(
        radius * (1 + stretch),
        radius * (1 - stretch * 0.45),
      );
      maskContext.fillStyle = "#fff";
      traceSmoothClosedPath(maskContext, shape);
      maskContext.fill();
      maskContext.restore();
    };

    const drawRevealedImage = () => {
      context.globalCompositeOperation = "source-over";
      context.clearRect(0, 0, boxWidth, boxHeight);
      context.drawImage(
        alternateImage,
        imageFit.x,
        imageFit.y,
        imageFit.width,
        imageFit.height,
      );
      context.globalCompositeOperation = "destination-in";
      context.drawImage(maskCanvas, 0, 0, boxWidth, boxHeight);
      context.globalCompositeOperation = "source-over";
    };

    function animate(timestamp) {
      animationFrame = 0;
      if (
        disposed ||
        !alternateReady ||
        !imageFit ||
        !isVisible ||
        !isInViewport
      ) {
        return;
      }

      if (isAlternatePinnedRef.current) {
        maskContext.globalCompositeOperation = "source-over";
        maskContext.clearRect(0, 0, boxWidth, boxHeight);
        maskContext.fillStyle = "#fff";
        maskContext.fillRect(0, 0, boxWidth, boxHeight);
        drawRevealedImage();
        return;
      }

      const interactive = pointerInside && target !== null;
      const idleActive =
        !reducedMotion &&
        !pointerInside &&
        activePointerId === null &&
        timestamp - lastUserActivity >= IDLE.delayMs;

      if (idleActive && !wasIdle) {
        idleStartTime = timestamp;
        idleOrigin = current ? { ...current } : null;
        lastMorphTime = timestamp;
      }
      wasIdle = idleActive;

      let idleMix = 0;
      if (idleActive) {
        const progress = Math.min(
          (timestamp - idleStartTime) / IDLE.blendInMs,
          1,
        );
        idleMix = 1 - Math.pow(1 - progress, 3);
      }

      if (idleActive) {
        const path = getIdlePosition(timestamp);
        target = idleOrigin
          ? {
            x: idleOrigin.x + (path.x - idleOrigin.x) * idleMix,
            y: idleOrigin.y + (path.y - idleOrigin.y) * idleMix,
          }
          : path;
      }

      const elapsed = lastFrameTime
        ? Math.min(timestamp - lastFrameTime, 50)
        : 16;
      lastFrameTime = timestamp;

      // 1. Follow the target and measure motion.
      let moveX = 0;
      let moveY = 0;
      if (target) {
        if (!current) {
          current = { ...target };
        }
        const follow = reducedMotion
          ? 1
          : 1 - Math.exp(-elapsed / (idleActive ? IDLE.followMs : SHARD.followMs));
        const previousX = current.x;
        const previousY = current.y;
        current.x += (target.x - current.x) * follow;
        current.y += (target.y - current.y) * follow;
        moveX = current.x - previousX;
        moveY = current.y - previousY;
        const instantSpeed = (Math.hypot(moveX, moveY) / elapsed) * 1000;
        // Heavier smoothing so the size-grow term does not pulse.
        speed += (instantSpeed - speed) * 0.08;

        // Low-pass filter the movement direction. A single noisy frame can no
        // longer flip the heading and swing the blob.
        if (Math.hypot(moveX, moveY) > 0.02) {
          dirX += (moveX - dirX) * 0.06;
          dirY += (moveY - dirY) * 0.06;
          if (Math.hypot(dirX, dirY) > 0.4) {
            targetAngle = Math.atan2(dirY, dirX);
          }
        }
      }

      // 2. Fade the trail.
      const fadeStep = 1 - Math.exp(-elapsed / SHARD.fadeMs);
      if (reducedMotion) {
        maskContext.clearRect(0, 0, boxWidth, boxHeight);
      } else {
        maskContext.globalCompositeOperation = "destination-out";
        maskContext.fillStyle = `rgba(0, 0, 0, ${fadeStep})`;
        maskContext.fillRect(0, 0, boxWidth, boxHeight);
        maskContext.globalCompositeOperation = "source-over";
      }

      // 3. Shape morphing: continuous, slower, and only while active.
      if (current && !reducedMotion) {
        const morphInterval = idleActive ? IDLE.morphMs : SHARD.morphMs;
        const ready = timestamp - lastMorphTime > morphInterval;
        const active = idleActive || (interactive && speed > 60);
        if (ready && active) {
          shapeA = getMorphedShape(timestamp);
          shapeIndex = (shapeIndex + 1) % shapes.length;
          shapeB = shapes[shapeIndex];
          shapeMorphStart = timestamp;
          shapeMorphDuration = idleActive
            ? IDLE.morphDurationMs
            : SHARD.morphMs;
          lastMorphTime = timestamp;
        }
      }

      // 4. Orientation.
      if (current && !reducedMotion) {
        if (idleActive) {
          angle += elapsed * IDLE.spin;
        } else if (speed > 60) {
          const follow = 1 - Math.exp(-elapsed / SHARD.angleFollowMs);
          angle += wrapAngle(targetAngle - angle) * follow;
        }
      }

      // 5. Stamp while interacting or idle.
      if (current && (interactive || idleActive)) {
        const alpha = idleActive ? IDLE.opacity * idleMix * fadeStep : 1;
        if (alpha > 0.001) {
          const stretch =
            reducedMotion || idleActive
              ? 0
              : Math.min(speed * SHARD.stretch, SHARD.maxStretch);
          stampShard(
            timestamp,
            alpha,
            idleActive ? IDLE.radiusScale : 1,
            stretch,
          );
          lastStampTime = timestamp;
        }
      }

      drawRevealedImage();

      const stillFading =
        !reducedMotion && timestamp - lastStampTime < SHARD.fadeMs * 4.5;
      const waitingForIdle =
        !reducedMotion &&
        !pointerInside &&
        activePointerId === null &&
        timestamp - lastUserActivity < IDLE.delayMs;

      if (interactive || idleActive || stillFading || waitingForIdle) {
        scheduleFrame();
      } else {
        clearAll();
        current = null;
        target = null;
        speed = 0;
        lastFrameTime = 0;
        wasIdle = false;
      }
    }

    const updateTarget = (clientX, clientY) => {
      const bounds = canvas.getBoundingClientRect();
      if (!bounds.width || !bounds.height) {
        return;
      }

      target = { x: clientX - bounds.left, y: clientY - bounds.top };
      lastUserActivity = performance.now();
      if (!current) {
        current = { ...target };
      }
      pointerInside = true;
      scheduleFrame();
    };

    const handlePointerDown = (event) => {
      if (
        isAlternatePinnedRef.current ||
        !event.isPrimary ||
        event.button !== 0 ||
        activePointerId !== null
      ) {
        return;
      }

      activePointerId = event.pointerId;
      canvas.setPointerCapture(event.pointerId);
      updateTarget(event.clientX, event.clientY);
    };

    const handlePointerMove = (event) => {
      if (isAlternatePinnedRef.current) {
        return;
      }

      const isHoverPointer =
        event.pointerType === "mouse" || event.pointerType === "pen";
      const isActivePointer = activePointerId === event.pointerId;

      if ((isHoverPointer && activePointerId === null) || isActivePointer) {
        updateTarget(event.clientX, event.clientY);
      }
    };

    const handlePointerLeave = (event) => {
      if (isAlternatePinnedRef.current) {
        return;
      }

      if (
        activePointerId === null &&
        (event.pointerType === "mouse" || event.pointerType === "pen")
      ) {
        pointerInside = false;
        scheduleFrame();
      }
    };

    const endPointer = (event) => {
      if (activePointerId !== event.pointerId) {
        return;
      }

      activePointerId = null;
      pointerInside = false;
      scheduleFrame();
    };

    const handleVisibilityChange = () => {
      isVisible = !document.hidden;
      if (!isVisible && animationFrame) {
        window.cancelAnimationFrame(animationFrame);
        animationFrame = 0;
      } else {
        scheduleFrame();
      }
    };

    const intersectionObserver = new IntersectionObserver(([entry]) => {
      isInViewport = entry.isIntersecting;
      if (!isInViewport && animationFrame) {
        window.cancelAnimationFrame(animationFrame);
        animationFrame = 0;
      } else {
        scheduleFrame();
      }
    });

    document.addEventListener("visibilitychange", handleVisibilityChange);
    intersectionObserver.observe(canvas);

    const resizeObserver = new ResizeObserver(resizeCanvases);
    resizeObserver.observe(canvas);
    resizeCanvases();

    if (
      window.matchMedia("(hover: hover)").matches &&
      canvas.matches(":hover")
    ) {
      pointerInside = true;
    }

    Promise.all([
      waitForImage(primaryImage, "primary", imageLoadController.signal),
      waitForImage(alternateImage, "alternate", imageLoadController.signal),
    ])
      .then(() => {
        if (disposed) {
          return;
        }

        alternateReady = true;
        resizeCanvases();
        scheduleFrame();
      })
      .catch((error) => {
        if (!disposed) {
          console.error(
            "Portrait reveal disabled because an image failed to load.",
            error,
          );
        }
      });

    canvas.addEventListener("pointerdown", handlePointerDown);
    canvas.addEventListener("pointerenter", handlePointerMove);
    canvas.addEventListener("pointermove", handlePointerMove);
    canvas.addEventListener("pointerleave", handlePointerLeave);
    canvas.addEventListener("pointerup", endPointer);
    canvas.addEventListener("pointercancel", endPointer);
    canvas.addEventListener("lostpointercapture", endPointer);

    return () => {
      disposed = true;
      refreshPinnedModeRef.current = null;
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      canvas.removeEventListener("pointerdown", handlePointerDown);
      canvas.removeEventListener("pointerenter", handlePointerMove);
      canvas.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("pointerleave", handlePointerLeave);
      canvas.removeEventListener("pointerup", endPointer);
      canvas.removeEventListener("pointercancel", endPointer);
      canvas.removeEventListener("lostpointercapture", endPointer);

      if (animationFrame) {
        window.cancelAnimationFrame(animationFrame);
      }

      imageLoadController.abort();
      alternateImage.removeAttribute("src");
      maskCanvas.width = 0;
      maskCanvas.height = 0;
    };
  }, [alternateSrc, primaryImageRef]);

  useEffect(() => {
    isAlternatePinnedRef.current = isAlternatePinned;
    refreshPinnedModeRef.current?.(isAlternatePinned);
  }, [isAlternatePinned]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ touchAction: "pan-y" }}
      aria-hidden="true"
    />
  );
}