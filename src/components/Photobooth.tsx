import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
} from 'react';

import Webcam from 'react-webcam';

import { frameConfigs } from '../config/frames';

import type { FrameConfig, PhotoSlot } from '../types/frames';

import type {
  PhotoboothMode,
  Photo,
  Position,
} from '../types/photobooth';

const MAX_PHOTOS = 4;
const LANDSCAPE_RATIO = 16 / 9;


// Sticker assets are temporarily unused.
// const stickerOptions = ['/assets/stickers/leaf.png', '/assets/stickers/sparkles.png'];

// Request landscape video from the camera.
const videoConstraints: MediaTrackConstraints = {
  width: { ideal: 1280 },
  height: { ideal: 720 },
  aspectRatio: { ideal: LANDSCAPE_RATIO },
  facingMode: { ideal: 'user' },
};

function getRenderSlot(slot: PhotoSlot): PhotoSlot {
  const bleed = slot.bleed ?? 0;

  return {
    x: slot.x - bleed,
    y: slot.y - bleed,
    width: slot.width + bleed * 2,
    height: slot.height + bleed * 2,
  };
}

// Convert camera screenshots into landscape 16:9 images.
// This also handles mobile devices that return portrait video.
function createLandscapeImage(
  source: HTMLImageElement,
): HTMLImageElement | null {
  const sourceWidth = source.naturalWidth;
  const sourceHeight = source.naturalHeight;

  if (!sourceWidth || !sourceHeight) return null;

  const sourceRatio = sourceWidth / sourceHeight;

  let cropWidth = sourceWidth;
  let cropHeight = sourceHeight;
  let cropX = 0;
  let cropY = 0;

  if (sourceRatio > LANDSCAPE_RATIO) {
    cropWidth = sourceHeight * LANDSCAPE_RATIO;
    cropX = (sourceWidth - cropWidth) / 2;
  } else if (sourceRatio < LANDSCAPE_RATIO) {
    cropHeight = sourceWidth / LANDSCAPE_RATIO;
    cropY = (sourceHeight - cropHeight) / 2;
  }

  const canvas = document.createElement('canvas');

  canvas.width = Math.round(cropWidth);
  canvas.height = Math.round(cropHeight);

  const ctx = canvas.getContext('2d');

  if (!ctx) return null;

  ctx.drawImage(
    source,
    cropX,
    cropY,
    cropWidth,
    cropHeight,
    0,
    0,
    canvas.width,
    canvas.height,
  );

  const image = new Image();

  image.src = canvas.toDataURL('image/png');

  return image;
}

export default function Photobooth() {
  const webcamRef = useRef<Webcam | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const countdownIntervalRef = useRef<number | null>(null);

  const [selectedFrame, setSelectedFrame] =
    useState<FrameConfig | null>(null);

  const [frameImage, setFrameImage] =
    useState<HTMLImageElement | null>(null);

  const [mode, setMode] =
    useState<PhotoboothMode>('photo');

  const [photos, setPhotos] = useState<Photo[]>([]);
  const [photoCount, setPhotoCount] = useState(0);
  const [canTakePhoto, setCanTakePhoto] = useState(true);

  const [draggingPhoto, setDraggingPhoto] =
    useState<number | null>(null);

  // Sticker dragging is temporarily disabled.
  // const [draggingSticker, setDraggingSticker] = useState<number | null>(null);

  const [dragOffset, setDragOffset] = useState<Position>({
    x: 0,
    y: 0,
  });

  const [countdown, setCountdown] =
    useState<number | null>(null);

  // Sticker state is temporarily disabled.
  // const [stickers, setStickers] = useState<Sticker[]>([]);
  // const [selectedSticker, setSelectedSticker] = useState<number | null>(null);

  // Load selected frame.

  useEffect(() => {
    if (!selectedFrame) {
      setFrameImage(null);
      return;
    }

    const image = new Image();

    image.onload = () => setFrameImage(image);

    image.onerror = () => {
      console.error(`Failed to load frame: ${selectedFrame.src}`);
    };

    image.src = selectedFrame.src;

    return () => {
      image.onload = null;
      image.onerror = null;
    };
  }, [selectedFrame]);

  // Draw canvas.

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;

    if (!canvas || !frameImage || !selectedFrame) return;

    const ctx = canvas.getContext('2d');

    if (!ctx) return;

    const frameWidth = frameImage.naturalWidth;
    const frameHeight = frameImage.naturalHeight;

    canvas.width = frameWidth;
    canvas.height = frameHeight;

    ctx.clearRect(0, 0, frameWidth, frameHeight);

    // 1. Draw photos with bleed.

    photos.forEach((photo) => {
      const originalSlot = selectedFrame.slots[photo.slotIndex];

      if (!originalSlot) return;

      const slot = getRenderSlot(originalSlot);

      const drawWidth =
        photo.img.naturalWidth * photo.scale;

      const drawHeight =
        photo.img.naturalHeight * photo.scale;

      const drawX = slot.x + photo.offsetX;
      const drawY = slot.y + photo.offsetY;

      ctx.save();

      ctx.beginPath();
      ctx.rect(slot.x, slot.y, slot.width, slot.height);
      ctx.clip();

      ctx.drawImage(
        photo.img,
        drawX,
        drawY,
        drawWidth,
        drawHeight,
      );

      ctx.restore();
    });

    // 2. Draw frame overlay.

    ctx.drawImage(
      frameImage,
      0,
      0,
      frameWidth,
      frameHeight,
    );

    // Sticker rendering is temporarily disabled.
    // Original sticker drawing code is intentionally retained in git history.
  }, [
    frameImage,
    selectedFrame,
    photos,
  ]);

  useEffect(() => {
    drawCanvas();
  }, [drawCanvas]);

  // Reset application.

  const handleBack = () => {
    if (mode === 'decorate') {
      setMode('photo');
      setCanTakePhoto(false);
      return;
    }

    setSelectedFrame(null);
    setFrameImage(null);
    setPhotos([]);
    setPhotoCount(0);
    setMode('photo');
    setCanTakePhoto(true);
  };

  // Add photo using cover scaling and bleed.

  const addPhoto = (image: HTMLImageElement) => {
    if (!selectedFrame || photoCount >= MAX_PHOTOS) return;

    const originalSlot = selectedFrame.slots[photoCount];

    if (!originalSlot) return;

    const slot = getRenderSlot(originalSlot);

    const scale = Math.max(
      slot.width / image.naturalWidth,
      slot.height / image.naturalHeight,
    );

    const scaledWidth = image.naturalWidth * scale;
    const scaledHeight = image.naturalHeight * scale;

    const offsetX = (slot.width - scaledWidth) / 2;
    const offsetY = (slot.height - scaledHeight) / 2;

    const newPhoto: Photo = {
      img: image,
      slotIndex: photoCount,
      scale,
      offsetX,
      offsetY,
    };

    setPhotos((current) => [...current, newPhoto]);

    const nextCount = photoCount + 1;

    setPhotoCount(nextCount);
    setCanTakePhoto(true);

    if (nextCount === selectedFrame.slots.length) {
      setMode('decorate');
    }
  };

  // Capture photo.

  const takePhotoNow = () => {
    const src = webcamRef.current?.getScreenshot();

    if (!src) {
      setCanTakePhoto(true);
      return;
    }

    const sourceImage = new Image();

    sourceImage.onload = () => {
      const landscapeImage = createLandscapeImage(sourceImage);

      if (!landscapeImage) {
        setCanTakePhoto(true);
        return;
      }

      landscapeImage.onload = () => addPhoto(landscapeImage);

      landscapeImage.onerror = () => setCanTakePhoto(true);
    };

    sourceImage.onerror = () => setCanTakePhoto(true);

    sourceImage.src = src;
  };

  // Countdown.

  const capturePhoto = () => {
    if (!canTakePhoto || countdown !== null) return;

    setCanTakePhoto(false);
    setCountdown(3);

    let current = 3;

    countdownIntervalRef.current = window.setInterval(() => {
      current -= 1;

      if (current <= 0) {
        if (countdownIntervalRef.current !== null) {
          window.clearInterval(countdownIntervalRef.current);
          countdownIntervalRef.current = null;
        }

        setCountdown(null);
        takePhotoNow();
      } else {
        setCountdown(current);
      }
    }, 1000);
  };

  // Upload photo.

  const uploadPhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file || photoCount >= MAX_PHOTOS) {
      event.target.value = '';
      return;
    }

    if (!file.type.startsWith('image/')) {
      event.target.value = '';
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result !== 'string') return;

      const image = new Image();

      image.onload = () => addPhoto(image);

      image.onerror = () => setCanTakePhoto(true);

      image.src = reader.result;
    };

    reader.onerror = () => setCanTakePhoto(true);

    reader.readAsDataURL(file);

    event.target.value = '';
  };

  // Redo last photo.

  const redoLastPhoto = () => {
    if (photos.length === 0) return;

    setPhotos((current) => current.slice(0, -1));

    setPhotoCount((current) => Math.max(0, current - 1));

    setCanTakePhoto(true);
    setMode('photo');
  };

  // Canvas coordinates.

  const getCoords = (
    event: ReactMouseEvent<HTMLCanvasElement>,
  ): Position => {
    const canvas = canvasRef.current;

    if (!canvas) return { x: 0, y: 0 };

    const rect = canvas.getBoundingClientRect();

    return {
      x:
        (event.clientX - rect.left) *
        (canvas.width / rect.width),

      y:
        (event.clientY - rect.top) *
        (canvas.height / rect.height),
    };
  };

  // Mouse down.

  const handleMouseDown = (
    event: ReactMouseEvent<HTMLCanvasElement>,
  ) => {
    const { x, y } = getCoords(event);

    if (mode === 'photo' && selectedFrame) {
      for (let index = photos.length - 1; index >= 0; index--) {
        const photo = photos[index];

        if (!photo) continue;

        const originalSlot = selectedFrame.slots[photo.slotIndex];

        if (!originalSlot) continue;

        const slot = getRenderSlot(originalSlot);

        const insideSlot =
          x >= slot.x &&
          x <= slot.x + slot.width &&
          y >= slot.y &&
          y <= slot.y + slot.height;

        if (insideSlot) {
          setDraggingPhoto(index);

          setDragOffset({
            x: x - slot.x - photo.offsetX,
            y: y - slot.y - photo.offsetY,
          });

          return;
        }
      }
    }


  };

  // Mouse move.

  const handleMouseMove = (
    event: ReactMouseEvent<HTMLCanvasElement>,
  ) => {
    const { x, y } = getCoords(event);

    if (
      draggingPhoto !== null &&
      mode === 'photo' &&
      selectedFrame
    ) {
      setPhotos((current) => {
        const updated = [...current];

        const photo = updated[draggingPhoto];

        if (!photo) return current;

        const originalSlot = selectedFrame.slots[photo.slotIndex];

        if (!originalSlot) return current;

        const slot = getRenderSlot(originalSlot);

        const drawWidth =
          photo.img.naturalWidth * photo.scale;

        const drawHeight =
          photo.img.naturalHeight * photo.scale;

        const minOffsetX = slot.width - drawWidth;
        const minOffsetY = slot.height - drawHeight;

        const nextOffsetX = x - slot.x - dragOffset.x;
        const nextOffsetY = y - slot.y - dragOffset.y;

        updated[draggingPhoto] = {
          ...photo,

          offsetX: Math.min(
            Math.max(nextOffsetX, minOffsetX),
            0,
          ),

          offsetY: Math.min(
            Math.max(nextOffsetY, minOffsetY),
            0,
          ),
        };

        return updated;
      });
    }


  };

  // Mouse up.

  const handleMouseUp = () => {
    setDraggingPhoto(null);
  };

  // Sticker add, drag, and keyboard-delete handlers are temporarily disabled.
  // They can be restored when sticker functionality is needed again.

  // Download.

  const downloadPhoto = () => {
    const canvas = canvasRef.current;

    if (!canvas) return;

    const link = document.createElement('a');

    link.href = canvas.toDataURL('image/png');
    link.download = 'photo-strip.png';

    link.click();
  };

  // Cleanup.

  useEffect(() => {
    return () => {
      if (countdownIntervalRef.current !== null) {
        window.clearInterval(countdownIntervalRef.current);
      }
    };
  }, []);

  // Styles.

  const centerCol: CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 20,
    width: '100%',
  };

  const topBar: CSSProperties = {
    width: '100%',
    maxWidth: 700,
    minHeight: 60,
    position: 'relative',
    marginBottom: 10,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  };

  const buttonStyle: CSSProperties = {
    padding: '10px 20px',
    fontSize: 20,
    cursor: 'pointer',
    fontFamily: 'CantikaCute',
    color: '#2F4A63',
    border: '2px solid #2F4A63',
    borderRadius: 8,
    background: 'white',
  };

  const frameThumb: CSSProperties = {
    width: 140,
    height: 300,
    objectFit: 'contain',
    cursor: 'pointer',
    borderRadius: 12,
    boxShadow: '0 8px 8px rgba(0,0,0,0.15)',
    transition: 'transform 0.25s ease, box-shadow 0.25s ease',
  };

  const titleBar: CSSProperties = {
    margin: 0,
    lineHeight: '60px',
    textAlign: 'center',
    width: '100%',
  };

  const mainContent: CSSProperties = {
    width: '100%',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'flex-start',
  };

  return (
    <div style={centerCol}>
      <div style={topBar}>
        {selectedFrame && (
          <button
            type="button"
            style={{
              ...buttonStyle,
              position: 'absolute',
              left: 0,
              top: 10,
              height: 40,
              padding: '0 16px',
            }}
            onClick={handleBack}
          >
            ← Back
          </button>
        )}

        <h1 style={titleBar}>
          {!selectedFrame
            ? '₊✩‧₊˚ Select a frame ౨ৎ ˚₊✩‧₊'
            : mode === 'photo'
              ? '⋆｡‧˚ʚ Smile :) ɞ˚‧｡⋆'
              : 'Your photos are ready!'}
        </h1>
      </div>

      <div style={mainContent}>
        {!selectedFrame ? (
          <div className="frame-selection">
            {frameConfigs.map((frame) => (
              <img
                key={frame.id}
                src={frame.src}
                alt={frame.name}
                title={frame.name}
                onClick={() => {
                  setFrameImage(null);
                  setSelectedFrame(frame);
                  setPhotos([]);
                  setPhotoCount(0);
                  setMode('photo');
                  setCanTakePhoto(true);
                }}
                onMouseEnter={(event) => {
                  event.currentTarget.style.transform = 'scale(1.05)';
                }}
                onMouseLeave={(event) => {
                  event.currentTarget.style.transform = 'scale(1)';
                }}
                style={frameThumb}
              />
            ))}
          </div>
        ) : (
          <div className="photobooth-editor">
            <div className="photobooth-controls">
              {mode === 'photo' && (
                <>
                  <div className="webcam-container">
                    <Webcam
                      audio={false}
                      ref={webcamRef}
                      screenshotFormat="image/png"
                      videoConstraints={videoConstraints}
                      mirrored
                      style={{
                        width: '100%',
                        height: '100%',
                        aspectRatio: '16 / 9',
                        objectFit: 'cover',
                        display: 'block',
                        borderRadius: 12,
                      }}
                    />

                    {countdown !== null && (
                      <div className="countdown-overlay">
                        {countdown}
                      </div>
                    )}
                  </div>

                  <div className="photo-buttons">
                    {canTakePhoto && photoCount < MAX_PHOTOS && (
                      <>
                        <button
                          type="button"
                          style={buttonStyle}
                          onClick={capturePhoto}
                        >
                          Take Photo
                        </button>

                        <label style={buttonStyle}>
                          Upload

                          <input
                            type="file"
                            accept="image/*"
                            onChange={uploadPhoto}
                            style={{ display: 'none' }}
                          />
                        </label>
                      </>
                    )}

                    {photoCount > 0 && (
                      <button
                        type="button"
                        style={buttonStyle}
                        onClick={redoLastPhoto}
                      >
                        ⟳
                      </button>
                    )}
                  </div>

                  <p className="photo-progress">
                    {photoCount} / {selectedFrame.slots.length} photos
                  </p>
                </>
              )}

              {/* Sticker picker temporarily disabled.
              {mode === 'decorate' && (
                <div className="sticker-options">
                  <p>Choose your stickers</p>
                  {stickerOptions.map((src) => (
                    <img key={src} src={src} alt="Sticker" onClick={() => addSticker(src)} />
                  ))}
                </div>
              )}
              */}
            </div>

            <div className="canvas-container">
              {!frameImage ? (
                <div className="frame-loading">
                  Loading frame...
                </div>
              ) : (
                <canvas
                  ref={canvasRef}
                  className="photo-canvas"
                  onMouseDown={handleMouseDown}
                  onMouseMove={handleMouseMove}
                  onMouseUp={handleMouseUp}
                  onMouseLeave={handleMouseUp}
                />
              )}

              {mode === 'decorate' && frameImage && (
                <div className="download-container">
                  <button
                    type="button"
                    style={buttonStyle}
                    onClick={downloadPhoto}
                  >
                    Download
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
