"use client";

import { useEffect, useRef } from "react";

// ---------------------------------------------------------------------------
// Tuning knobs. Change these to adjust the feel of the reveal.
// ---------------------------------------------------------------------------
const SHARD = {
  radius: 0.27, // shard size as a share of the portrait width (large screens)
  radiusSmall: 0.21, // same, on screens under 700px wide
  speedGrow: 0.00035, // extra size per px/s of cursor speed
  maxGrow: 0.45, // cap on that extra size
  followMs: 55, // how closely the shard chases the cursor (lower = tighter)
  fadeMs: 240, // how long the trail lingers (time constant)
  morphMs: 110, // how often the shard changes shape while the cursor moves
  shapes: 8, // how many different jagged shapes to cycle through
  points: 12, // corners per shape
};

const IDLE = {
  delayMs: 1500, // wait this long after real pointer activity before resuming
  xAmplitude: 0.27, // horizontal travel as a share of the portrait width
  yAmplitude: 0.22, // vertical travel as a share of the portrait height
  xPeriod: 5200, // larger values create slower movement
  yPeriod: 6900,
  opacity: 0.72, // keep the autonomous reveal quieter than direct interaction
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

// Jagged, shattered-glass style polygons, normalised to a radius of 1.
function createShapes() {
  const random = mulberry32(7);
  return Array.from({ length: SHARD.shapes }, () => {
    const corners = [];
    for (let i = 0; i < SHARD.points; i += 1) {
      const angle =
        (i / SHARD.points) * Math.PI * 2 + (random() - 0.5) * 0.35;
      const spike = i % 2 === 0;
      const radius = spike ? 0.7 + random() * 0.3 : 0.3 + random() * 0.32;
      corners.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
    }
    return corners;
  });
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
        settleError(new Error(`Unable to decode the ${label} portrait image.`, {
          cause: error,
        }));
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
}) {
  const canvasRef = useRef(null);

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
    let shapeIndex = 0;
    let angle = 0;
    let imageFit = null;
    let boxWidth = 0;
    let boxHeight = 0;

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

    const getIdlePosition = (timestamp) => {
      // Two slightly different sine-wave periods create a smooth looping path
      // that does not look like a cursor moving in a repeated straight line.
      const x =
        boxWidth *
        (0.5 + IDLE.xAmplitude * Math.sin(timestamp / IDLE.xPeriod));
      const y =
        boxHeight *
        (0.5 + IDLE.yAmplitude * Math.sin(timestamp / IDLE.yPeriod + 1.15));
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
      const sizeChanged =
        canvas.width !== pixelWidth || canvas.height !== pixelHeight;

      if (
        !sizeChanged &&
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

      if (sizeChanged) {
        // Setting width/height also clears the canvas and resets its transform.
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
        maskCanvas.width = pixelWidth;
        maskCanvas.height = pixelHeight;
        context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
        maskContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      }

      imageFit = nextFit;
      boxWidth = width;
      boxHeight = height;
      scheduleFrame();
    };

    // Draws one jagged shard into the mask at the current cursor position.
    const stampShard = () => {
      const share = boxWidth < 700 ? SHARD.radiusSmall : SHARD.radius;
      const grow = Math.min(speed * SHARD.speedGrow, SHARD.maxGrow);
      const radius = boxWidth * share * (1 + grow);
      const shape = shapes[shapeIndex];

      maskContext.save();
      maskContext.translate(current.x, current.y);
      maskContext.rotate(angle);
      maskContext.scale(radius, radius * 0.92);
      maskContext.fillStyle = "#fff";
      maskContext.beginPath();
      shape.forEach(([x, y], index) => {
        if (index === 0) {
          maskContext.moveTo(x, y);
        } else {
          maskContext.lineTo(x, y);
        }
      });
      maskContext.closePath();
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

      const idleActive =
        !reducedMotion &&
        !pointerInside &&
        activePointerId === null &&
        timestamp - lastUserActivity >= IDLE.delayMs;

      // While idle, drive the same target used by the real pointer. This keeps
      // one rendering pipeline for both autonomous and user-controlled motion.
      if (idleActive) {
        target = getIdlePosition(timestamp);
      }

      const elapsed = lastFrameTime
        ? Math.min(timestamp - lastFrameTime, 50)
        : 16;
      lastFrameTime = timestamp;

      // 1. The shard chases the cursor, and we measure how fast it moves.
      if (target) {
        if (!current) {
          current = { ...target };
        }
        const follow = reducedMotion
          ? 1
          : 1 - Math.exp(-elapsed / SHARD.followMs);
        const previousX = current.x;
        const previousY = current.y;
        current.x += (target.x - current.x) * follow;
        current.y += (target.y - current.y) * follow;
        const instantSpeed =
          (Math.hypot(current.x - previousX, current.y - previousY) /
            elapsed) *
          1000;
        speed += (instantSpeed - speed) * 0.2;
      }

      // 2. Old shards fade away, which leaves the trail behind the cursor.
      if (reducedMotion) {
        maskContext.clearRect(0, 0, boxWidth, boxHeight);
      } else {
        maskContext.globalCompositeOperation = "destination-out";
        maskContext.fillStyle = `rgba(0, 0, 0, ${1 - Math.exp(-elapsed / SHARD.fadeMs)})`;
        maskContext.fillRect(0, 0, boxWidth, boxHeight);
        maskContext.globalCompositeOperation = "source-over";
      }

      // 3. Stamp while the user is interacting or while the idle animation runs.
      if ((pointerInside || idleActive) && current) {
        if (
          !reducedMotion &&
          speed > 40 &&
          timestamp - lastMorphTime > SHARD.morphMs
        ) {
          shapeIndex = (shapeIndex + 1) % shapes.length;
          angle =
            Math.atan2(target.y - current.y, target.x - current.x) +
            (Math.random() - 0.5) * 0.9;
          lastMorphTime = timestamp;
        }
        // The idle reveal is intentionally softer than the user-controlled one.
        if (idleActive) {
          maskContext.save();
          maskContext.globalAlpha = IDLE.opacity;
          stampShard();
          maskContext.restore();
        } else {
          stampShard();
        }
        lastStampTime = timestamp;
      }

      drawRevealedImage();

      const stillFading =
        !reducedMotion && timestamp - lastStampTime < SHARD.fadeMs * 4.5;
      const waitingForIdle =
        !reducedMotion &&
        !pointerInside &&
        activePointerId === null &&
        timestamp - lastUserActivity < IDLE.delayMs;

      if (pointerInside || idleActive || stillFading || waitingForIdle) {
        scheduleFrame();
      } else {
        clearAll();
        current = null;
        target = null;
        speed = 0;
        lastFrameTime = 0;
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
      const isHoverPointer =
        event.pointerType === "mouse" || event.pointerType === "pen";
      const isActivePointer = activePointerId === event.pointerId;

      if ((isHoverPointer && activePointerId === null) || isActivePointer) {
        updateTarget(event.clientX, event.clientY);
      }
    };

    const handlePointerLeave = (event) => {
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

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ touchAction: "pan-y" }}
      aria-hidden="true"
    />
  );
}